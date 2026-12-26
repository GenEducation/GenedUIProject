/**
 * A chapter's lesson as the partner reviews it (backend ADR 0055): one draft or live revision, its steps in teaching order,
 * corrected and published as a whole. Only chapters whose `SourceView.partner_status` is set have one.
 */
import type { AddedQuestion } from "./sources";

/** What the partner sees for such a chapter; null or absent for a chapter on the earlier review. */
export type LessonStatus =
  | "preparing"
  | "taking_longer"
  | "paused"
  | "upload_clearer_copy"
  | "ready_for_review"
  | "published"
  | "published_changes_preparing";

export interface RevisionStatus {
  source_id: string;
  live_revision_id: string | null;
  draft_revision_id: string | null;
  stage: string;
  actions: string[];
}

export type LessonRule =
  | { kind: "mcq"; mode?: "single" | "set_equality"; correct_option_id?: string | null; correct_option_ids?: string[] | null }
  | { kind: "numeric"; expected: string; unit?: string }
  | { kind: "numeric_set"; expected: string[] }
  | { kind: "symbolic"; expected: string }
  | { kind: "string_set"; accepted: string[] }
  | { kind: "sequence"; expected_order: string[] }
  | { kind: "matching"; pairs: { left: string; right: string }[] }
  | { kind: "grouping"; groups: { name: string; members: string[] }[] }
  | { kind: "blanks"; blanks: { accepted: string[] }[] }
  | { kind: "activity"; mode: string; rubric?: string | null; example_answer?: string | null; passage?: string | null }
  | { kind: "judge" | "rubric" };

export interface LessonQuestion {
  prompt: string;
  options?: { id: string; text: string }[];
  rule: LessonRule;
}

interface MaterialBase {
  resource_id: string;
  profiles: { profile: "web" | "device"; available: boolean }[];
}
export type LessonMaterial = MaterialBase &
  (
    | { kind: "teaching"; content: { title: string; text: string[] } }
    | { kind: "question" | "activity"; content: LessonQuestion }
    /** `resource_id` is the picture's id in the visual library. */
    | { kind: "visual"; content: unknown }
  );

export interface LessonStep {
  node_id: string;
  title: string;
  materials: LessonMaterial[];
}

export interface LessonView {
  source_id: string;
  revision_id: string;
  /** Names this exact version: a correction or a publication of any other is refused (409). */
  digest: string;
  sections: { section_id: string; title: string; nodes: LessonStep[] }[];
  coverage: { official_id: string; wording: string; node_refs: string[]; taught: boolean; checked: boolean }[];
  readiness: { ready: boolean; reasons: string[] };
}

export interface LessonEdit {
  resource_id: string;
  target: "chapter" | "node" | "item" | "visual";
  scope: "shared";
  /** `undo` takes back the draft's latest correction, whatever it was. */
  operation: "add" | "remove" | "regenerate" | "undo";
  /** The question the partner accepted; only with `add`. */
  value?: { kind: "question"; question: AddedQuestion };
  /** What to do differently; only with `regenerate`. */
  guidance?: string;
}
/** A question for a step that is not in the lesson yet. `device_note`: why the device couldn't show it; null when it can. */
export interface StepQuestion {
  question: AddedQuestion;
  device_note: string | null;
}
/** The server's limit on `LessonEdit.guidance` and on the idea for a new question. */
export const MAX_GUIDANCE = 300;
