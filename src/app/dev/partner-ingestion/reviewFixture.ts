/**
 * Dev-only: a chapter waiting on the partner's review, answered from memory so the review popup can be tried without a
 * backend. Three lesson steps: one to decide (with two versions of one question), one more to decide, and one Zoovi is still
 * writing, whose questions arrive about 20 s after the popup opens. SYNTHETIC content throughout.
 *
 * The Zoovi device is played too: whether a question fits is worked out from its text after every change (as the backend
 * does), each concept's device pool follows from that, `/shorten` suggests a shorter version, and "Number Play" has a few
 * accepted pictures in each device state.
 */
import type {
  AuthoringResponse,
  BankNode,
  BankPackage,
  BankQuestion,
  DeviceEligibility,
  DeviceLimits,
  DevicePictureItem,
  DeviceQuestionTally,
  DeviceReview,
  ShortenSuggestion,
} from "@/features/partner/types/sources";
import type { VisualDetail, VisualSummary } from "@/features/partner/types/visuals";

export const REVIEW_ID = "preview-7";

const node = (key: string, title: string, concept: string): BankNode => ({
  section_key: key, title, quarantined: [], status: "incomplete", reviewable: 0, review_floor: 3,
  draft_ready: false, approved_ready: false, publishable: false,
  concepts: [{
    concept_key: `${key}:c`, title: concept, status: "planned", why: null, understanding: null, misconceptions: [],
    obligations: [{ key: "o", statement: `Compare ${concept.toLowerCase()}`, production: false, draft_families: 0,
                    approved_families: 0, draft_covered: true, approved_covered: false }],
    open_slots: [],
  }],
}); // prettier-ignore

function question(id: string, section: string, family: string, prompt: string, options: string[]): BankQuestion {
  return {
    question_id: id, section_key: section, concept_key: `${section}:c`, state: "draft", version: 1, revision: 1,
    origin: "ai", verification: "solver_agreed", concept_in_chapter: true, tier: "weak",
    question: {
      body: { id, section_key: section, concept_key: `${section}:c`, prompt, answer_kind: "mcq", origin: "ai_assisted",
              options, correct_option_index: 0 },
      meta: { obligation_keys: ["o"], evidence_kind: "recognise", strength: "weak", strength_reason: "SYNTHETIC",
              family_key: family, difficulty: "medium", provenance: "original_curriculum_aligned",
              source_basis: "SYNTHETIC", verification: "solver_agreed" },
    },
  }; // prettier-ignore
}

export function reviewBank(): BankPackage {
  return {
    version: "d".repeat(64),
    findings: [],
    nodes: [
      node("1", "Fractions: Equal shares", "Equal shares"),
      node("2", "Fractions: Comparing fractions", "Comparing fractions"),
      node("3", "Fractions: Fractions on a line", "Fractions on a line"),
      node("4", "Fractions: Fractions around us", "Fractions around us"),
    ],
    questions: [
      question("a", "1", "fa", "A roti is cut into 4 equal parts. What is one part called?", ["One quarter", "One half", "One third"]),
      question("b", "1", "fb", "Which shape is cut into equal shares?", ["A square cut through the middle", "A circle cut off-centre"]),
      question("c", "1", "fc", "How many halves make a whole?", ["2", "3", "4"]),
      question("a2", "1", "fa", "A pizza is cut into 4 equal slices. What is one slice called?", ["One quarter", "One half", "One fifth"]),
      question("d", "2", "fd", "Which is bigger: 1/3 or 1/5?", ["1/3", "1/5"]),
      question("e", "2", "fe", "Which is smallest?", ["1/8", "1/2", "1/4"]),
      question("e2", "2", "fe2", "Which of these fractions is the biggest?", ["1/2", "1/3", "1/4", "1/5", "1/6", "1/7", "1/8", "1/9"]),
      question("b2", "1", "fb2",
        "Meena folds a square sheet of paper exactly in half along its diagonal and then folds it in half again. When she opens it, how many equal parts does she see?",
        ["2", "4", "8"]), // prettier-ignore
      ...[["h", "fh", "Half a chapati is shared by 2. What does each get?"], ["i", "fi", "Which is more: half or a quarter of a mango?"],
          ["j", "fj", "3 of 4 equal slices are eaten. What fraction is left?"]].map(([id, fam, prompt]) => ({
        ...question(id, "4", fam, prompt, ["One quarter", "One half"]),
        state: "accepted" as const,
      })),
      { ...question("k", "4", "fk", "Which share is fair?", ["Each friend gets an equal piece of the cake", "One friend gets most"]),
        state: "accepted" as const }, // prettier-ignore
    ],
    device_limits: DEVICE_LIMITS,
    runs: [{ run_id: "r3", scope: "node", section_key: "3", state: "running", spent_usd: 0, detail: null, nodes: [],
             created_at: new Date().toISOString() }], // prettier-ignore
    summary: {
      nodes: 3, questions: 6, accepted: 0, needs_attention: 0, draft_ready_nodes: 0, capability_gap_nodes: 0,
      incomplete_nodes: 3, concepts: { planned: 3, held: 0, not_planned: 0, capability_gap: 0 },
      approved_ready_nodes: 0, publishable_nodes: 0, open_issues: 0, authoring: "running",
    },
  }; // prettier-ignore
}

/** The device's single-choice screen, small on purpose so the dev page has something to fix. */
export const DEVICE_LIMITS: DeviceLimits = {
  profile: "gened-p4-touch-v1",
  formats: { single_choice: { max_options: 6, max_chars: 24, max_stem_chars: 90 } },
};
const LIMIT = DEVICE_LIMITS.formats.single_choice;

/** Can the device show it? Worked out from the text, so an edit changes the answer, as on the backend. */
function deviceOf(q: BankQuestion): DeviceEligibility {
  const b = q.question.body;
  const options = b.options ?? [];
  if (options.length > LIMIT.max_options) return { eligible: false, refusal: "too_many_options" };
  if (b.prompt.length > LIMIT.max_stem_chars) return { eligible: false, refusal: "stem_too_long" };
  if (options.some((o) => o.length > LIMIT.max_chars)) return { eligible: false, refusal: "entry_too_long" };
  return { eligible: true, refusal: null };
}

/** A concept's device pool: three families the device can show make it resilient, two finishable, fewer not yet. */
function pool(qs: BankQuestion[]) {
  const families = new Set(qs.filter((q) => q.device?.[PROFILE]?.eligible).map((q) => q.question.meta.family_key)).size;
  const alternate = families >= 3 ? "resilient" : families === 2 ? "needs_alternate" : "not_completable";
  return { [PROFILE]: { units: families, clean_path: families > 0, families, strong_families: 0, alternate } as const };
}

/** `POST .../shorten`: a shorter version that keeps the meaning (here: fewer words), or none when nothing can go. */
export function shorten(bank: BankPackage, id: string): ShortenSuggestion {
  const q = bank.questions.find((x) => x.question_id === id)!;
  const b = q.question.body;
  const cut = (text: string, max: number) => {
    if (text.length <= max) return text;
    const words = text.split(" ");
    while (words.join(" ").length > max - 1 && words.length > 1) words.splice(Math.max(1, words.length - 2), 1);
    return words.join(" ").replace(/[,.]$/, "") + (text.endsWith("?") && !words.join(" ").endsWith("?") ? "?" : "");
  };
  return {
    question_id: id, version: q.version, profile: PROFILE, refusal: deviceOf(q).refusal ?? "",
    prompt: cut(b.prompt, LIMIT.max_stem_chars),
    options: b.options ? b.options.map((o) => cut(o, LIMIT.max_chars)) : null,
  }; // prettier-ignore
}

/** Re-derive each step's readiness after a decision, as the backend does: three accepted families cover a step. */
export function settle(bank: BankPackage): BankPackage {
  for (const q of bank.questions) q.device = { [PROFILE]: deviceOf(q) };
  for (const n of bank.nodes) {
    const mine = bank.questions.filter((q) => q.section_key === n.section_key && q.state !== "rejected");
    n.concepts[0].pool = pool(mine);
    n.concepts[0].pool_accepted = pool(mine.filter((q) => q.state === "accepted"));
    const families = new Set(
      bank.questions
        .filter((q) => q.section_key === n.section_key && q.state === "accepted")
        .map((q) => q.question.meta.family_key),
    ).size;
    const done = families >= n.review_floor;
    Object.assign(n, { approved_ready: done, publishable: done, status: done ? "ready_for_review" : "incomplete", reviewable: families });
    n.concepts[0].obligations[0].approved_covered = done;
  }
  bank.summary.accepted = bank.questions.filter((q) => q.state === "accepted").length;
  // What each unfinished step still needs once nothing is left to decide (backend ADR 0049).
  bank.actions = bank.nodes
    .filter((n) => !n.publishable)
    .map((n) => {
      const accepted = new Set(
        bank.questions.filter((q) => q.section_key === n.section_key && q.state === "accepted").map((q) => q.question.meta.family_key),
      ).size;
      const drafts = bank.questions.filter((q) => q.section_key === n.section_key && q.state === "draft").length;
      return {
        section_key: n.section_key,
        title: n.title,
        actions: [
          ...(drafts ? [{ kind: "decide_proposals" as const, count: drafts }] : []),
          {
            kind: "add_question" as const,
            concept_key: `${n.section_key}:c`,
            concept: n.concepts[0].title,
            obligation_key: "o",
            needed: Math.max(n.review_floor - accepted, 1),
            detail: n.concepts[0].obligations[0].statement,
          },
        ],
      };
    });
  return bank;
}

const PROFILE = "gened-p4-touch-v1";

function tally(qs: BankQuestion[]): DeviceQuestionTally {
  const fits = (q: BankQuestion) => q.device?.[PROFILE]?.eligible ?? false;
  const refusals: Record<string, number> = {};
  for (const q of qs) {
    const code = q.device?.[PROFILE]?.refusal;
    if (code) refusals[code] = (refusals[code] ?? 0) + 1;
  }
  const accepted = qs.filter((q) => q.state === "accepted");
  return {
    total: qs.length, compatible: qs.filter(fits).length, accepted: accepted.length,
    accepted_compatible: accepted.filter(fits).length, length_only: refusals.entry_too_long ?? 0, refusals,
  }; // prettier-ignore
}

/** `GET /device-review`, worked out from the bank and the accepted pictures as they stand. */
export function deviceReview(bank: BankPackage, pictures: DevicePictureItem[] = []): DeviceReview[] {
  const live = bank.questions.filter((q) => q.state !== "rejected");
  const count = (s: DevicePictureItem["status"]) => pictures.filter((p) => p.status === s).length;
  return [{
    profile: PROFILE, ready: null, questions: tally(live),
    steps: bank.nodes.map((n) => ({ section_key: n.section_key, title: n.title, ready: null,
                                    questions: tally(live.filter((q) => q.section_key === n.section_key)) })),
    pictures: { total: pictures.length, ready: count("ready"), refused: count("refused"), waiting: count("waiting"),
                not_marked: count("not_marked"), problems: {}, items: pictures },
  }]; // prettier-ignore
}

// ---- Number Play's pictures, for the visual review: one on the device, one to check, one that can't be made, one pending.

const visual = (n: number, title: string, over: Partial<VisualDetail> = {}): VisualDetail => ({
  id: `pv-${n}`, kind: "figure", origin: "textbook_crop", content_hash: `hash-${n}`, component_id: `cmp-${n}`,
  source_id: "preview-3", subject: "Mathematics", grade: 6, chapter: "Number Play", title, image_sha256: `sha-${n}`,
  width: 1600, height: 1200, state: "accepted", parent_id: null, created_at: new Date(Date.UTC(2026, 9, 13, 9, n)).toISOString(),
  critique: { passes: true, problems: [] }, image_url: null,
  concept: { component_id: `cmp-${n}`, source_id: "preview-3", subject: "Mathematics", grade: 6, chapter: "Number Play",
             section_title: "SYNTHETIC section", title, definition: "SYNTHETIC definition.", passages: [], figure_descriptions: [],
             feedback: null },
  spec: null, checks: {}, provenance: {}, decision: null, regeneration: null, family: [], device_readable: false, ...over,
}); // prettier-ignore

export function numberPlayVisuals() {
  const visuals = [
    visual(1, "SYNTHETIC: Number grid to 100", { device_readable: true }),
    visual(2, "SYNTHETIC: Place-value chart"),
    visual(3, "SYNTHETIC: Abacus with four rods", { device_readable: true }),
    visual(4, "SYNTHETIC: Dot pattern", { state: "pending" }),
  ];
  const device: Record<string, DevicePictureItem> = {
    "pv-1": { candidate_id: "pv-1", origin: "textbook_crop", title: visuals[0].title, status: "ready", problems: [] },
    "pv-2": { candidate_id: "pv-2", origin: "textbook_crop", title: visuals[1].title, status: "not_marked", problems: [] },
    "pv-3": { candidate_id: "pv-3", origin: "textbook_crop", title: visuals[2].title, status: "refused", problems: ["text_too_small"] },
  };
  const summary = (v: VisualDetail): VisualSummary => ({
    id: v.id, kind: v.kind, origin: v.origin, content_hash: v.content_hash, component_id: v.component_id, source_id: v.source_id,
    subject: v.subject, grade: v.grade, chapter: v.chapter, title: v.title, caption: null, image_sha256: v.image_sha256,
    width: v.width, height: v.height, state: v.state, parent_id: v.parent_id, created_at: v.created_at, critique: v.critique,
    image_url: v.image_url,
  }); // prettier-ignore
  return {
    list: (state: string) => visuals.filter((v) => v.state === state).map(summary),
    get: (id: string) => visuals.find((v) => v.id === id),
    pictures: () => Object.values(device),
    /** Marked readable: the device picture is made a moment later. */
    markReadable(id: string) {
      const v = visuals.find((x) => x.id === id);
      if (v) v.device_readable = true;
      if (device[id]) device[id] = { ...device[id], status: "waiting" };
      setTimeout(() => device[id] && (device[id] = { ...device[id], status: "ready" }), 4000);
    },
    decide(id: string, accept: boolean) {
      const v = visuals.find((x) => x.id === id);
      if (!v) return;
      v.state = accept ? "accepted" : "rejected";
      if (accept) device[id] = { candidate_id: id, origin: v.origin, title: v.title, status: "not_marked", problems: [] };
    },
  };
}

/** A released chapter's bank (Number Play): every question accepted and nothing still writing, for its device review. */
export function releasedBank(): BankPackage {
  const bank = reviewBank();
  finishStepThree(bank);
  bank.questions = bank.questions.map((q) => ({ ...q, state: "accepted" as const }));
  return bank;
}

/** Zoovi finishes writing step 3. */
export function finishStepThree(bank: BankPackage): void {
  bank.runs = bank.runs.map((r) => ({ ...r, state: "ready" as const }));
  bank.questions.push(
    question("f", "3", "ff", "Where is 1/2 on a line from 0 to 1?", ["In the middle", "At the end"]),
    question("g", "3", "fg", "Which mark is 1/4?", ["The first of four equal jumps", "The last jump"]),
  );
}

export const REVIEW_AUTHORING: AuthoringResponse = {
  sections: [{ key: "1", title: "Equal shares", text: "SYNTHETIC." }],
  concepts: [{ key: "1:c", section_key: "1", title: "Equal shares", definition: "SYNTHETIC." }],
  removed: [{ item_key: "p1", section_key: "1", prompt: "Shade one half of the shape in the picture.", reason: "answer_check_disagreed",
              options: ["The left half", "The top half"], run_key: null, needs_concept: false }], // prettier-ignore
  printed: [
    { item_key: "k1", section_key: "1", concept_key: "1:c", prompt: "Colour 1/2 of the circle.", format: "mcq", needs_keyboard: false,
      options: ["Left half", "Top quarter"], expected_numeric: null },
    { item_key: "k2", section_key: "2", concept_key: "2:c", prompt: "Write which is bigger: 2/3 or 2/5.", format: "words", needs_keyboard: true,
      options: [], expected_numeric: null },
  ], // prettier-ignore
  authored: { answers: {}, added: [] },
  authored_at: null,
};

/** What a question request for one step brings back: two new drafts, each its own family. */
export function addedFor(section: string, n: number): BankQuestion[] {
  return [
    question(`x${n}`, section, `fx${n}`, `Which picture shows 1/${n % 5 + 2} shaded?`, ["The first", "The second"]),
    question(`y${n}`, section, `fy${n}`, `Is 1/${n % 4 + 2} more or less than 1/${n % 4 + 3}?`, ["More", "Less"]),
  ];
}
