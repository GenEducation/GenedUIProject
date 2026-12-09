/**
 * The review as the partner sees it: a list of lesson steps, each in exactly one group (needs you, Zoovi is writing, waiting on
 * GenEd, done) and each holding its own work in three lanes (to do, accepted, rejected). Pure: built from the bank package, the
 * authoring response and the partner's unsaved textbook work, so it can be tested without rendering anything.
 */
import { needLabel, waitsOnPlan } from "../StepGuide";
import { deviceShortConcepts } from "../DeviceFit";
import { deviceFixes } from "./deviceFix";
import { answerOf, draftOf, type AnswerDraft } from "./forms";
import type {
  AddedQuestion,
  AuthoringResponse,
  BankNode,
  BankPackage,
  BankQuestion,
  PictureQuestion,
  PrintedQuestion,
  RemovedQuestion,
  StepAction,
} from "../../types/sources";

export type StepGroup = "needs" | "writing" | "gened" | "done";

export const GROUP_ORDER: StepGroup[] = ["needs", "writing", "gened", "done"];
export const GROUP_LABEL: Record<StepGroup, string> = {
  needs: "Needs you",
  writing: "Zoovi is writing",
  gened: "Waiting on GenEd",
  done: "Done",
};

/** Whether accepting a draft moves its step forward: two versions of one question count once. */
export type DraftCount = "counts" | "repeat" | null;

/** Something in a step's To do lane. Zoovi's drafts are required; textbook items are optional and never block the step. */
export type TodoItem =
  | { kind: "zoovi"; id: string; q: BankQuestion; count: DraftCount; fresh: boolean }
  | { kind: "printed_answer"; id: string; q: RemovedQuestion }
  | { kind: "printed_retype"; id: string; q: PrintedQuestion }
  | { kind: "picture"; id: string; q: PictureQuestion };

/** Something already settled in the step. */
export type DoneItem =
  | { kind: "zoovi"; id: string; q: BankQuestion }
  | { kind: "own"; id: string; q: AddedQuestion }
  | { kind: "printed_answer"; id: string; q: RemovedQuestion }
  | { kind: "printed_kept"; id: string; q: PrintedQuestion; edited: boolean }
  | { kind: "picture"; id: string; q: PictureQuestion };

export type GoneItem =
  | { kind: "zoovi"; id: string; q: BankQuestion }
  | { kind: "picture"; id: string; q: PictureQuestion };

export interface Goal {
  key: string;
  statement: string;
  concept: string;
  covered: boolean;
  activity: boolean;
}

export interface ReviewStep {
  key: string;
  index: number;
  /** The step's own name, without the chapter title every step repeats. */
  name: string;
  title: string;
  group: StepGroup;
  /** One short phrase for the rail: "3 to decide", "Needs 2 questions", "Done". */
  need: string;
  todo: TodoItem[];
  optional: TodoItem[];
  /** Optional items not yet answered, chosen or rewritten. */
  optionalLeft: number;
  accepted: DoneItem[];
  rejected: GoneItem[];
  /** What is still missing once nothing is left to decide (backend ADR 0049), without the "decide" action. */
  missing: StepAction[];
  goals: Goal[];
  /** Different questions accepted against the floor the step needs; `applies` is false for activity-only steps. */
  families: { accepted: number; floor: number; applies: boolean };
  /** Zoovi is writing for this step now. */
  writing: boolean;
  node: BankNode | null;
  /** Questions here the device can't show and the chapter needs on it (not ones only adding a spare). */
  deviceFixes: number;
  /** Concepts here a learner can't yet finish on the device from the accepted questions (what the publish screen flags). */
  deviceShort: number;
}

/** The partner's textbook work, as typed (saved or not). */
export interface TextbookWork {
  answers: Record<string, AnswerDraft>;
  added: AddedQuestion[];
  removedKeys: Set<string>;
  pictureChoices: Record<string, string>;
}

const doubtedStates = new Set(["needs_partner_check", "unverified"]);
export const isDoubted = (q: BankQuestion) => doubtedStates.has(q.verification);

/** For each draft, does it count towards its step? Families already accepted, then earlier drafts, take the count first. */
export function draftCounts(questions: BankQuestion[]): Map<string, DraftCount> {
  const fam = (q: BankQuestion) => q.question.meta.family_key;
  const taken = new Set(questions.filter((q) => q.state === "accepted").map(fam));
  const out = new Map<string, DraftCount>();
  for (const q of questions) {
    if (q.state !== "draft") continue;
    const f = fam(q);
    if (!f) out.set(q.question_id, null);
    else if (taken.has(f)) out.set(q.question_id, "repeat");
    else {
      taken.add(f);
      out.set(q.question_id, "counts");
    }
  }
  return out;
}

/** The common start of every step's title ("CHANGE OF HEART: "), or "" when they don't share one. */
export function sharedParent(titles: string[]): string {
  if (titles.length < 2) return "";
  const head = /^(.{2,80}?):\s+/.exec(titles[0])?.[1];
  return head && titles.every((t) => t.startsWith(`${head}: `)) ? head : "";
}

/** A step's own name: no repeated chapter title, no "Parent step.:" breadcrumb. */
export function stepName(title: string, parent: string): string {
  const own = parent && title.startsWith(`${parent}: `) ? title.slice(parent.length + 2) : title;
  return /^(.*?[.?!]):\s+(.+)$/.exec(own)?.[2] ?? own;
}

export function buildSteps(input: {
  pkg: BankPackage | null;
  authoring: AuthoringResponse | null;
  work: TextbookWork;
  fresh: Set<string>;
  /** Steps with a question request open (``*``: the whole chapter). */
  generating: Set<string>;
  queued: boolean;
  /** Questions the partner chose to keep app-only: not counted as device fixes. */
  keptAppOnly?: ReadonlySet<string>;
}): ReviewStep[] {
  const { pkg, authoring, work, fresh, generating, queued, keptAppOnly } = input;
  const neededHere = new Map<string, number>();
  for (const f of deviceFixes(pkg, keptAppOnly))
    if (f.needed) neededHere.set(f.sectionKey, (neededHere.get(f.sectionKey) ?? 0) + 1);
  const nodes = pkg?.nodes ?? [];
  const base: { key: string; title: string; node: BankNode | null }[] = nodes.length
    ? nodes.map((n) => ({ key: n.section_key, title: n.title, node: n }))
    : (authoring?.sections ?? []).map((s) => ({ key: s.key, title: s.title, node: null }));
  const parent = sharedParent(base.map((b) => b.title));
  const edited = new Set(work.added.flatMap((q) => (q.replaces ? [q.replaces] : [])));
  // Textbook items whose step isn't in the package still need a home: the first step takes them.
  const known = new Set(base.map((b) => b.key));
  const home = (key: string) => (known.has(key) ? key : base[0]?.key);

  return base.map(({ key, title, node }, index) => {
    const mine = <T extends { section_key: string }>(xs: T[] | undefined) =>
      (xs ?? []).filter((x) => home(x.section_key) === key);
    const questions = mine(pkg?.questions);
    const counts = draftCounts(questions);
    const drafts = questions.filter((q) => q.state === "draft");

    const todo: TodoItem[] = drafts.map((q) => ({
      kind: "zoovi",
      id: q.question_id,
      q,
      count: counts.get(q.question_id) ?? null,
      fresh: fresh.has(q.question_id),
    }));
    const optional: TodoItem[] = [];
    const accepted: DoneItem[] = questions
      .filter((q) => q.state === "accepted")
      .map((q) => ({ kind: "zoovi", id: q.question_id, q }));
    const rejected: GoneItem[] = questions
      .filter((q) => q.state === "rejected")
      .map((q) => ({ kind: "zoovi", id: q.question_id, q }));

    // An answer counts from its first keystroke, so an answered question stays where the partner is typing it, marked
    // Answered, instead of jumping lanes mid-word. Only unanswered ones count as left.
    let optionalLeft = 0;
    for (const q of mine(authoring?.removed)) {
      const draft = work.answers[q.item_key] ?? draftOf(q, undefined);
      if (!answerOf(q, draft)) optionalLeft += 1;
      optional.push({ kind: "printed_answer", id: q.item_key, q });
    }
    for (const q of mine(authoring?.printed)) {
      if (q.needs_keyboard && !edited.has(q.item_key)) {
        optionalLeft += 1;
        optional.push({ kind: "printed_retype", id: q.item_key, q });
      }
      else accepted.push({ kind: "printed_kept", id: q.item_key, q, edited: edited.has(q.item_key) });
    }
    for (const q of mine(authoring?.pictures)) {
      if (work.removedKeys.has(q.item_key)) rejected.push({ kind: "picture", id: q.item_key, q });
      else if (q.status === "held") {
        // Same for a picture: choosing one leaves it in place, marked chosen.
        if (!work.pictureChoices[q.item_key]) optionalLeft += 1;
        optional.push({ kind: "picture", id: q.item_key, q });
      } else if (q.status !== "removed") accepted.push({ kind: "picture", id: q.item_key, q });
    }
    for (const q of work.added.filter((a) => home(a.section_key) === key))
      accepted.push({ kind: "own", id: q.id, q });

    const actions = pkg?.actions?.find((a) => a.section_key === key);
    const missing = (actions?.actions ?? []).filter((a) => a.kind !== "decide_proposals");
    const planned = (node?.concepts ?? []).filter(
      (c) => c.status === "planned" || c.status === "capability_gap",
    );
    const goals: Goal[] = planned.flatMap((c) =>
      c.obligations.map((o) => ({
        key: `${c.concept_key}/${o.key}`,
        statement: o.statement,
        concept: c.title,
        covered: o.approved_covered,
        activity: o.production,
      })),
    );
    const families = {
      accepted: new Set(
        questions.filter((q) => q.state === "accepted").map((q) => q.question.meta.family_key),
      ).size,
      floor: Math.max(node?.review_floor ?? 0, 1),
      applies: goals.some((g) => !g.activity),
    };
    const writing = generating.has(key) || generating.has("*");

    let group: StepGroup;
    if (!node) group = optionalLeft ? "needs" : "done";
    else if (node.publishable) group = "done";
    else if (waitsOnPlan(actions)) group = "gened";
    else if (drafts.length === 0 && writing) group = "writing";
    else group = "needs";

    const device = neededHere.get(key) ?? 0;
    const baseNeed =
      group === "done"
        ? drafts.length
          ? `Done · ${drafts.length} to decide`
          : optionalLeft
            ? `Done · ${optionalLeft} optional`
            : "Done"
        : group === "writing"
          ? queued
            ? "Waiting to start"
            : "Zoovi is writing"
          : group === "gened"
            ? "Waiting on GenEd"
            : drafts.length
              ? `${drafts.length} to decide`
              : node
                ? (missing.length ? needLabel({ section_key: key, title, actions: missing }) : null) ??
                  "Needs questions"
                : `${optionalLeft} to answer`;
    // Only once Zoovi has written for the step: before that every concept is short and saying so is noise.
    const short = node && !writing && group !== "gened" ? deviceShortConcepts(node.concepts).length : 0;
    const need =
      device && (group === "needs" || group === "done")
        ? `${baseNeed} · ${device} device ${device === 1 ? "fix" : "fixes"}`
        : short && (group === "needs" || group === "done")
          ? `${baseNeed} · ${short} not ready on the device`
          : baseNeed;

    return {
      key,
      index,
      name: stepName(title, parent),
      title,
      group,
      need,
      todo,
      optional,
      optionalLeft,
      accepted,
      rejected,
      missing,
      goals,
      families,
      writing,
      node,
      deviceFixes: device,
      deviceShort: short,
    };
  });
}

/** The next step that needs the partner, after ``from`` (wrapping round), never ``from`` itself. */
export function nextNeeding(steps: ReviewStep[], from: string | null): ReviewStep | null {
  const open = steps.filter((s) => s.group === "needs" && s.key !== from);
  const at = steps.findIndex((s) => s.key === from);
  return open.find((s) => s.index > at) ?? open[0] ?? null;
}
