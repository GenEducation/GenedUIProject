import { asError } from "@/utils/errors";
import type { LessonQuestion, LessonStep, LessonView } from "../types/lesson";

/** A step with the book heading it sits under, in teaching order. */
export type ReviewStep = LessonStep & { section: string };

export const stepsOf = (view: LessonView): ReviewStep[] =>
  view.sections.flatMap((s) => s.nodes.map((n) => ({ ...n, section: s.title })));

const plain = (heading: string) => heading.replace(/^[\d.\s]+/, "").replace(/\s+/g, " ").trim().toLowerCase();
/** The book prints a heading with its number and the lesson sometimes without: the same words are the same heading. */
export const sameHeading = (a: string, b: string) => plain(a) === plain(b);

/** A step's name in the list of steps: its own number when the book gives one. */
export const stepLabel = (step: LessonStep, index: number) =>
  /^\d/.test(step.title) ? step.title : `${index + 1}. ${step.title}`;

/** The rows of a table the reader kept as text (`a | b` on each line), or null when the paragraph isn't one. */
export function tableRows(text: string): string[][] | null {
  const rows = text.split("\n").filter((l) => l.trim()).map((l) => l.split("|").map((c) => c.trim()));
  const width = rows[0]?.length ?? 0;
  return rows.length > 1 && width > 1 && rows.every((r) => r.length === width) ? rows : null;
}

/** The pictures of one step. Those of no step (the cover, the chapter's opening) are shown with the first. */
export const picturesFor = <T extends { node_title?: string | null }>(pictures: T[], steps: LessonStep[], index: number): T[] =>
  pictures.filter((p) => {
    const at = steps.findIndex((s) => p.node_title != null && sameHeading(s.title, p.node_title));
    return (at < 0 ? 0 : at) === index;
  });

export const questionsOf = (step: LessonStep) =>
  step.materials.flatMap((m) => (m.kind === "question" || m.kind === "activity" ? [m] : []));

/** A question's answer as the partner reads it: the choices with the right ones marked, or the answer in lines. */
export function answerOf({ options = [], rule }: LessonQuestion): {
  choices?: { text: string; right: boolean }[];
  lines?: string[];
} {
  switch (rule.kind) {
    case "mcq": {
      const right = new Set(rule.correct_option_ids ?? (rule.correct_option_id ? [rule.correct_option_id] : []));
      return { choices: options.map((o) => ({ text: o.text, right: right.has(o.id) })) };
    }
    case "numeric":
      return { lines: [rule.unit && rule.unit !== "none" ? `${rule.expected} ${rule.unit}` : rule.expected] };
    case "numeric_set":
      return { lines: [rule.expected.join(", ")] };
    case "symbolic":
      return { lines: [rule.expected] };
    case "string_set":
      return { lines: [rule.accepted.join(" or ")] };
    case "sequence":
      return { lines: rule.expected_order.map((t, i) => `${i + 1}. ${t}`) };
    case "matching":
      return { lines: rule.pairs.map((p) => `${p.left} → ${p.right}`) };
    case "grouping":
      return { lines: rule.groups.map((g) => `${g.name}: ${g.members.join(", ")}`) };
    case "blanks":
      return { lines: rule.blanks.map((b, i) => `Blank ${i + 1}: ${b.accepted.join(" or ")}`) };
    case "activity":
      return { lines: [rule.example_answer || rule.rubric || ""].filter(Boolean) };
    default:
      return {};
  }
}

/** Why a correction was refused, in words: the server sends some refusals as bare codes. */
export function refusal(error: unknown, fallback: string): string {
  const { message } = asError(error);
  return message && !/^[a-z_]+$/.test(message) ? message : fallback;
}

/** What this browser sent for a lesson: what it asked before, so new questions can be marked, and how many changes went. */
interface Sent {
  prompts: string[];
  count: number;
}
const sentKey = (sourceId: string) => `zoovi_lesson_sent:${sourceId}`;
const promptsOf = (view: LessonView) => stepsOf(view).flatMap((s) => questionsOf(s).map((q) => q.content.prompt));

function readSent(sourceId: string): Sent | null {
  try {
    const kept = JSON.parse(localStorage.getItem(sentKey(sourceId)) ?? "null") as Partial<Sent> | null;
    return kept && Array.isArray(kept.prompts) && typeof kept.count === "number" ? (kept as Sent) : null;
  } catch {
    return null;
  }
}

/** One more change was sent. The first of a batch (`first`) also keeps what the lesson asked before it. */
export function rememberSent(view: LessonView, first: boolean) {
  const kept = readSent(view.source_id);
  const next: Sent = first || !kept ? { prompts: promptsOf(view), count: 1 } : { ...kept, count: kept.count + 1 };
  try {
    localStorage.setItem(sentKey(view.source_id), JSON.stringify(next));
  } catch {
    // Storage is full or blocked: the review works the same, without the marks or Undo.
  }
}
export function forgetSent(sourceId: string) {
  try {
    localStorage.removeItem(sentKey(sourceId));
  } catch {
    // Nothing was kept.
  }
}
/** How many changes this browser last sent for the lesson; 0 when it sent none. */
export const sentCount = (sourceId: string): number => readSent(sourceId)?.count ?? 0;

/** The questions that are new since changes were last sent; empty when none were. */
export function newPrompts(view: LessonView): Set<string> {
  const before = readSent(view.source_id)?.prompts;
  return new Set(before ? promptsOf(view).filter((p) => !before.includes(p)) : []);
}
