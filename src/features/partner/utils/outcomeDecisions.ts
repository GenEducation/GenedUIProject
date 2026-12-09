/**
 * The outcome check's decisions, worked out from what the partner answered (pure, so it is tested on its own).
 *
 * The backend keeps the chapter waiting (`outcome_state.pending`) until every item has an answer: each outcome not found
 * is removed or kept on named pages, each topic outside the chosen outcomes is tested (an outcome added) or taught without
 * a test (`supporting`), and each section of such topics has a choice. A section kept as background reading settles its
 * topics too, and a section whose topics are all answered needs nothing more. Confirming then either re-reads the chapter
 * (outcomes or pages changed, `outcome_check.confirm`) or goes straight on to writing questions.
 */
import type { OutcomeCheck, OutcomeCheckDecisions } from "../types/sources";

export type NotFoundChoice = "remove" | "keep";
export type TopicChoice = "add" | "supporting";
export type SectionChoice = "add_outcome" | "supporting_reading";

/** What the partner answered in this popup. A key holding `null` is an answer they cleared; a missing key: untouched. */
export interface OutcomeAnswers {
  notFound: Record<string, NotFoundChoice | null>;
  pages: Record<string, string>;
  topics: Record<string, TopicChoice | null>;
  sections: Record<string, SectionChoice | null>;
}

export const NO_ANSWERS: OutcomeAnswers = { notFound: {}, pages: {}, topics: {}, sections: {} };

/** Pages typed as "3, 5" (a comma or space between them) as page numbers; anything else is ignored. */
export function parsePages(text: string): number[] {
  return [
    ...new Set(
      text
        .split(/[\s,]+/)
        .map((p) => Number(p))
        .filter((p) => Number.isInteger(p) && p > 0),
    ),
  ].sort((a, b) => a - b);
}

/** A section's choice: the partner's, else one made in an earlier check. */
export function sectionChoice(check: OutcomeCheck, a: OutcomeAnswers, key: string): SectionChoice | null {
  if (key in a.sections) return a.sections[key];
  return check.supporting_sections.find((s) => s.section_key === key)?.choice ?? null;
}

/** A topic's choice: the partner's; else its section's background reading; else one confirmed in an earlier check. */
export function topicChoice(check: OutcomeCheck, a: OutcomeAnswers, key: string): TopicChoice | null {
  if (key in a.topics) return a.topics[key];
  const topic = check.also_taught.find((t) => t.key === key);
  if (!topic) return null;
  if (sectionChoice(check, a, topic.section_key) === "supporting_reading") return "supporting";
  return topic.supporting ? "supporting" : null;
}

/** An outcome not found is answered once it is removed, or kept with at least one page named. */
export function notFoundAnswered(a: OutcomeAnswers, code: string): boolean {
  const choice = a.notFound[code];
  return choice === "remove" || (choice === "keep" && parsePages(a.pages[code] ?? "").length > 0);
}

/**
 * A section is answered by its own choice, or once every topic in it is: all taught without a test is the same as
 * keeping it as background reading (sent as such), and a topic given an outcome re-reads the chapter anyway.
 */
export function sectionAnswered(check: OutcomeCheck, a: OutcomeAnswers, key: string): boolean {
  if (sectionChoice(check, a, key)) return true;
  const section = check.supporting_sections.find((s) => s.section_key === key);
  const topics = section?.concept_keys ?? [];
  return topics.length > 0 && topics.every((t) => topicChoice(check, a, t) !== null);
}

/** What is still unanswered, by kind; the confirm waits until it is all zero. */
export function leftToDecide(check: OutcomeCheck, a: OutcomeAnswers) {
  const notFound = check.not_found.filter((n) => !notFoundAnswered(a, n.lo_code)).length;
  const topics = check.also_taught.filter((t) => topicChoice(check, a, t.key) === null).length;
  const sections = check.supporting_sections.filter((s) => !sectionAnswered(check, a, s.section_key)).length;
  return { notFound, topics, sections, total: notFound + topics + sections };
}

/** Every answer at once, as `POST /v1/sources/{id}/outcome-check` takes them. */
export function decisionsOf(check: OutcomeCheck, a: OutcomeAnswers): OutcomeCheckDecisions {
  const suggestedIn = (sectionKey: string) =>
    check.also_taught.find((t) => t.section_key === sectionKey && t.suggested_lo_code)?.suggested_lo_code ?? undefined;
  const sections: OutcomeCheckDecisions["sections"] = [];
  for (const s of check.supporting_sections) {
    const own = sectionChoice(check, a, s.section_key);
    if (own === "add_outcome") sections.push({ section_key: s.section_key, choice: own, lo_code: suggestedIn(s.section_key) });
    else if (own === "supporting_reading") sections.push({ section_key: s.section_key, choice: own });
    // Every topic in it taught without a test: the section is background reading.
    else if (s.concept_keys.length > 0 && s.concept_keys.every((t) => topicChoice(check, a, t) === "supporting"))
      sections.push({ section_key: s.section_key, choice: "supporting_reading" });
  }
  return {
    remove: check.not_found.filter((n) => a.notFound[n.lo_code] === "remove").map((n) => n.lo_code),
    keep: check.not_found
      .filter((n) => a.notFound[n.lo_code] === "keep")
      .map((n) => ({ lo_code: n.lo_code, pages: parsePages(a.pages[n.lo_code] ?? "") }))
      .filter((k) => k.pages.length > 0),
    add: [
      ...new Set(
        check.also_taught
          .filter((t) => topicChoice(check, a, t.key) === "add" && t.suggested_lo_code)
          .map((t) => t.suggested_lo_code!),
      ),
    ],
    supporting: check.also_taught.filter((t) => topicChoice(check, a, t.key) === "supporting").map((t) => t.key),
    sections,
  };
}

/**
 * Whether confirming re-reads the chapter (as `outcome_check.confirm` decides): an outcome removed or added, pages named
 * that differ from before, or a section newly kept as reading. Otherwise GenEd goes straight on to writing questions.
 */
export function rereads(check: OutcomeCheck, d: OutcomeCheckDecisions, current: string[]): boolean {
  if (d.remove.length > 0 || d.add.some((c) => !current.includes(c))) return true;
  const before = new Map(check.not_found.map((n) => [n.lo_code, n.kept_pages.join(",")]));
  if (d.keep.some((k) => before.get(k.lo_code) !== k.pages.join(","))) return true;
  const previous = new Map(check.supporting_sections.map((s) => [s.section_key, s.choice]));
  return d.sections.some((s) => s.choice === "supporting_reading" && previous.get(s.section_key) !== "supporting_reading");
}

/** A chapter keeps at least one learning outcome (the backend refuses otherwise): false when this would remove them all. */
export function keepsAnOutcome(d: OutcomeCheckDecisions, current: string[]): boolean {
  const left = current.filter((c) => !d.remove.includes(c));
  return left.length + d.add.filter((c) => !current.includes(c)).length > 0;
}
