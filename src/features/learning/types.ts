/**
 * The lesson screen's contract with the new backend (`feat/visual-library`):
 * - teacher turns: `gened_tutoring/turns/contracts.py` (stream protocol `teacher_turn_stream_v3`);
 * - the session payload: `gened_tutoring/schema_v5.py` (`teacher_node_v5`), only the fields the UI reads;
 * - answers and the report: `gened_learning/routes.py`, `gened_learning/reporting.py`.
 * The UI never decides correctness or progression; it renders what these say.
 */
import type { SkillLevel } from "@/components/report-card/types";
import type { InstanceState } from "@/features/student/learner/types";

export type { ActiveNode, InstanceState, InstanceNextAction } from "@/features/student/learner/types";

// ── Teacher turns ──────────────────────────────────────────────────────────

export type TurnKind = "opening" | "learner_message" | "result_reaction" | "hint" | "regenerate";
export type VoiceLanguage = "en" | "hi" | "hi-Latn" | "mr" | "pa" | "ta" | "te" | "kn";

/**
 * `POST /v1/instances/{id}/teacher-turns`. The server enforces which fields go with which kind:
 * `learner_message` needs `text` + `latency_ms`; `hint` needs `item_id`; `result_reaction` needs
 * `attempt_id`; `regenerate` needs `regenerates`; `modality: "voice"` needs `language`.
 */
export interface TurnRequest {
  /** Client-made UUID: retrying the same POST resumes the same turn. */
  turn_id: string;
  kind: TurnKind;
  instance_node_id: string;
  text?: string;
  latency_ms?: number;
  attempt_id?: string;
  activity_attempt_id?: string;
  item_id?: string;
  routing_mode?: "auto" | "conversation_only";
  regenerates?: string;
  /** The turn this one cuts off, and the last seq the learner saw of it. */
  interrupts?: { turn_id: string; visible_seq: number };
  modality?: "text" | "voice";
  language?: VoiceLanguage;
  /** The learner session whose confirmed check deliveries a message may answer (backend ADR 0035 decision 5). */
  session_id?: string;
  /**
   * The message came from a reading control on the book panel (W1). It is conversation whatever its words: never an answer,
   * never engagement, never progress. Needs `routing_mode: "conversation_only"`.
   */
  reading_intent?: "read_with_me" | "read_it";
  /**
   * The message is a pick on the board's quick chips: one of the step's printed questions, or a chip's ask (backend
   * `screen_intent`). Conversation whatever its words, never an answer. Needs `routing_mode: "conversation_only"`.
   */
  screen_intent?: ScreenIntent;
}

/** What a reading control asks of the tutor. */
export type ReadingIntent = NonNullable<TurnRequest["reading_intent"]>;

/** What the learner picked on the board's quick chips (backend `ScreenIntent`). */
export type ScreenIntent = "practice_question" | "concepts" | "examples" | "practice" | "notes";

/** A live voice session's handle for the screen (`voice_wire_v1` `screen_action`): the tutor answers aloud, in the conversation. */
export interface VoiceLink {
  /**
   * A pick, or a recorded answer or activity attempt to react to; `learnerText` is shown as the learner's turn. `inChat` runs
   * instead when the voice cannot carry it (reconnecting, closed, or the server refused it), so nothing the learner did on screen
   * goes unanswered.
   */
  act: (
    action:
      | { intent: ScreenIntent; text: string }
      | { intent: "reaction"; attempt_id?: string; activity_attempt_id?: string },
    learnerText: string | null,
    inChat: () => void,
  ) => void;
  /** An activity needs the microphone (or is playing a passage): hold the conversation's microphone until released. */
  hold: (on: boolean) => void;
  /** A client diagnostic for the server's logs: a plain event name and numbers or flags only, never words or ids. */
  report?: (event: string, detail?: Record<string, number | boolean>) => void;
}

export type FailureReason =
  | "first_token_timeout" | "stream_interrupted" | "model_error" | "policy_refused" | "safety_refused"
  | "safety_unavailable" | "prepare_failed" | "record_failed" | "context_drift";

export type InterruptionCause =
  | "learner_stop" | "superseded" | "client_gone" | "deadline" | "server_lost" | "server_shutdown";

interface Sequenced {
  v: 3;
  turn_id: string;
  seq: number;
}

/** Set when a regenerate turn replays its source's committed facts; nothing was recorded again. */
interface Fact extends Sequenced {
  replayed_from?: string | null;
}

export interface TurnStartedEvent extends Sequenced {
  type: "turn_started";
  kind: TurnKind;
  instance_node_id: string;
  session_id?: string | null;
  instance_revision: number;
  protocol: "teacher_turn_stream_v3";
  regenerates?: string | null;
}
export interface SafetyAppliedEvent extends Fact {
  type: "safety_applied";
  response_mode: "constrained" | "safe_template";
}
export interface AnswerRecordedEvent extends Fact {
  type: "answer_recorded";
  attempt_id: string;
  item_id: string;
  outcome: "correct" | "incorrect" | "quarantined";
  correct?: boolean | null;
  round_state: "open" | "passed" | "failed";
}
export interface StateChangedEvent extends Fact {
  type: "state_changed";
  instance: InstanceState;
}
/** No URL: resolve the group against the presentation manifest. At most one per turn. */
export interface FigurePresentedEvent extends Fact {
  type: "figure_presented";
  figure_group_id: string;
}
/** `text` is null exactly when withheld (redacted, or suppressed past the transcript); the seq still counts. */
export interface TextDeltaEvent extends Sequenced {
  type: "text_delta";
  text: string | null;
  redacted?: boolean;
  suppressed?: boolean;
}
export interface TurnCompletedEvent extends Sequenced {
  type: "turn_completed";
  status: "completed" | "incomplete";
  finish_reason: "stop" | "max_tokens" | "blocked" | "other";
  first_token_ms?: number | null;
  duration_ms?: number | null;
}
export interface TurnFailedEvent extends Sequenced {
  type: "turn_failed";
  reason: FailureReason;
  retryable: boolean;
  /** `regenerate` exactly when retryable. */
  retry: "none" | "regenerate";
}
/** The canonical transcript ends at `transcript_through_seq`: drop any text rendered past it. */
export interface TurnInterruptedEvent extends Sequenced {
  type: "turn_interrupted";
  cause: InterruptionCause;
  transcript_through_seq: number;
}
/** Sent after silence; not sequenced, never moves the resume cursor. */
export interface KeepaliveEvent {
  v: 3;
  type: "keepalive";
  turn_id: string;
  committed_through_seq: number;
}

export type SequencedTurnEvent =
  | TurnStartedEvent | SafetyAppliedEvent | AnswerRecordedEvent | StateChangedEvent | FigurePresentedEvent
  | TextDeltaEvent | TurnCompletedEvent | TurnFailedEvent | TurnInterruptedEvent;
export type TurnStreamFrame = SequencedTurnEvent | KeepaliveEvent;

export const TERMINAL_EVENT_TYPES = ["turn_completed", "turn_failed", "turn_interrupted"] as const;

/** `GET /v1/instances/{id}/teacher-turns`: a node's recorded turns, oldest first. */
export interface RecordedTurn {
  turn_id: string;
  kind: TurnKind;
  status: string;
  route?: "opening" | "answer" | "doubt" | "engagement" | "result_reaction" | "hint" | "safety" | "confirm_reading" | null;
  learner_text?: string | null;
  teacher_text?: string | null;
  attempt_id?: string | null;
  created_at: string;
  closed_at?: string | null;
  redacted?: boolean;
  item_id?: string | null;
  outcome?: "correct" | "incorrect" | "quarantined" | null;
  correct?: boolean | null;
  failure_reason?: FailureReason | null;
  committed_through_seq?: number;
  transcript_through_seq?: number | null;
  figure_group_ids: string[];
}

export interface TurnInterruptOut {
  turn_id: string;
  status: string;
  transcript_through_seq?: number | null;
}

// ── Session payload and pictures ───────────────────────────────────────────

/** One picture. Show `learner_alt_text`; `tutor_description` is the tutor's, never the learner's. */
export interface FigureCrop {
  source: "generated_visual" | "textbook_crop";
  id: string;
  width_px: number;
  height_px: number;
  mime: string;
  printed_text: string;
  learner_alt_text: string;
}

export interface FigureGroup {
  id: string;
  reading_order: number;
  after_chunk_id?: string | null;
  figures: FigureCrop[];
}

export interface CheckOption {
  id: string;
  text: string;
}

export interface CheckItem {
  id: string;
  prompt: string;
  response_type: "numeric" | "numeric_set" | "symbolic" | "string_set" | "mcq" | "sequence" | "matching" | "grouping" | "blanks" | "rubric";
  role: "checkpoint" | "formative_probe";
  options: CheckOption[];
  figure_groups: FigureGroup[];
  /** `multiple`: an `mcq` whose key is a set of options, answered by choosing several (`teacher_node_v9`, W2 P1). */
  selection?: "single" | "multiple";
  /** A `matching` check's left-hand entries to pair with `options` (`teacher_node_v9`); a `grouping` check's entries to sort into the
   *  groups in `options`, and a `blanks` check's blank numbers to fill from the bank in `options` (`teacher_node_v11`, W2 P2b). */
  left_entries?: string[];
  /** How a `numeric` or `symbolic` check's answer is entered: a number line, a slider, or tiles (`teacher_node_v10`, W2 P2). */
  entry?: CheckEntry | null;
  /** A `rubric` check: whether it is answered by typing or by speaking, and the length band of a written answer (`teacher_node_v12`, W2 P6/P7). */
  task?: { mode: "written" | "spoken"; min_chars: number; max_chars: number } | null;
}

/** The result of a written answer (`POST .../written-responses`): a committed attempt with feedback, or the rubric's neutral probe (nothing committed). */
export interface WrittenResult {
  status: "committed" | "needs_clarification";
  attempt_id: string | null;
  outcome: "correct" | "incorrect" | "unscorable" | null;
  correct: boolean | null;
  round_state: "open" | "passed" | "failed" | null;
  replayed: boolean;
  /** Authored level descriptors, or a neutral retry code the interface words; never a model's words. */
  feedback:
    | { kind: "criteria"; criteria: { criterion: string; title: string; met: boolean; shown: string; next: string | null; error_tags: string[] }[] }
    | { kind: "retry"; code: string; retry: boolean; reason: string }
    | null;
  clarification: { criterion: string; probe: string; remaining: number } | null;
  instance: InstanceState;
}

export interface WrittenBody {
  request_id: string;
  item_id: string;
  expected_revision: number;
  text: string;
  latency_ms: number;
  session_id?: string;
  clarification?: string;
}

export type CheckEntry =
  | { mode: "number_line" | "slider"; min: string; max: string; step: string }
  | { mode: "tiles"; tiles: string[] };

export interface NodeOutline {
  node_id: string;
  title: string;
  type: "teach" | "practice" | "assess";
}

/** One chunk of a passage as printed: a paragraph, or a glossary `note` that sits beside it (`teacher_node_v8`). */
export interface PassageChunk {
  id: string;
  element_type: string;
  text: string;
  page: number;
}

/** A part of a passage: the book's own part ("I", "II") or a piece between two interruptions. */
export interface PassageSegment {
  segment: number;
  chunks: PassageChunk[];
}

/** A text the learner reads, complete up to the segment the step's activities refer to; never beyond it. */
export interface Passage {
  id: string;
  title: string;
  /** What the text is written in, from the book's metadata. `null`: unknown, so it is not read aloud or listened to. Absent from
   * an older payload: listening is offered as before. */
  language?: string | null;
  segments: PassageSegment[];
}

/** One key idea of a step, as the curriculum names and defines it. */
export interface LessonConcept {
  id: string;
  title: string;
  definition: string;
}

/** A learning outcome of the chapter a step serves. */
export interface LessonOutcome {
  id: string;
  code: string;
  title: string;
}

/** An open question printed in the book for the step: for discussion with the tutor, never scored. */
export interface DiscussionPrompt {
  id: string;
  prompt: string;
}

/** What the step's own chunks are for in a reading-based chapter (`teacher_node_v8`). */
export type ReadingRole = "pre_reading" | "reading" | "post_reading" | "mixed";

/**
 * `GET /v1/instances/{id}/teacher-payload`, narrowed to what the screen reads. The payload is the version the session
 * was stored as (v5 to v8), so the reading fields are absent on an older one: no passage, no panel.
 */
export interface TeacherPayload {
  schema_version: string;
  node: {
    id: string;
    title: string;
    type: "teach" | "practice" | "assess";
    teach_only: boolean;
    sections: Array<{ id: string; title: string; path: string[]; chunks: Array<{ id: string; element_type?: string; text: string; page: number }> }>;
    figure_groups: FigureGroup[];
    check_items: CheckItem[];
    reading_role?: ReadingRole | null;
    passages?: Passage[];
    est_minutes: number;
    /** The step's key ideas (`teacher_node_v12`+; absent on an older stored payload). */
    components?: LessonConcept[];
    /** The learning outcomes the step serves. */
    parent_los?: LessonOutcome[];
    /** The book's printed open questions for the step: discussion only, no key, no score. */
    discussion_prompts?: DiscussionPrompt[];
  };
  student_context: {
    /** Up to 3 upcoming nodes: the progress rail's look-ahead (the backend has no full plan list yet). */
    next_nodes: NodeOutline[];
  };
}

/** One picture's signed URL (relative to the API; it expires at `expires_at`). */
export interface ManifestFigure {
  figure_group_id: string;
  url: string;
  width_px: number;
  height_px: number;
  mime: string;
  sha256: string;
}

/** `GET …/teacher-payload/presentation-manifest`: keyed by picture id, the current node's pictures only. */
export interface PresentationManifest {
  /** Unix seconds. */
  expires_at: number;
  figures: Record<string, ManifestFigure>;
}

// ── Answers and the report ─────────────────────────────────────────────────

export type AnswerResponse =
  | { kind: "numeric"; value: string }
  | { kind: "choice"; option_ids: string[] }
  | { kind: "text"; text: string }
  | { kind: "ordered"; items: unknown[] }
  | { kind: "pairs"; pairs: unknown[] };

/** `POST /v1/instances/{id}/responses`. */
export interface AnswerBody {
  request_id: string;
  item_id: string;
  expected_revision: number;
  channel: "typed" | "choice" | "voice";
  latency_ms: number;
  assisted?: boolean;
  response?: AnswerResponse;
  transcript?: string;
  confirmed_reading?: boolean;
  /** The learner session the check's delivery was confirmed in; without it the answer is refused (`check_not_delivered`). */
  session_id?: string;
}

export type { DeliveryBody } from "./delivery/checkDelivery";

/** `needs_confirmation`: nothing was committed; `reading` holds a "did you mean …?" to resubmit. */
export interface AnswerResult {
  attempt_id: string | null;
  outcome: "correct" | "incorrect" | "unscorable" | "quarantined" | "needs_confirmation";
  correct: boolean | null;
  eligibility_reason: string | null;
  round_id: string | null;
  round_state: "open" | "passed" | "failed" | null;
  replayed: boolean;
  instance: InstanceState;
  reading?: { item_id: string; original: string; suggestion: string } | null;
}

/**
 * How the learner did on one section (canonical step) of the chapter, from its latest pass: the share of its questions
 * right on the first try without help. 60% passes. `not_attempted`: finished with nothing answered; `not_reached`: not yet.
 */
export interface RevisitSection {
  instance_node_id: string;
  node_id: string;
  /** 1-based, in plan order. */
  step: number;
  title: string;
  type: "teach" | "practice" | "assess";
  status: "passed" | "below_pass_mark" | "not_attempted" | "not_reached";
  scored: number;
  correct: number;
  /** 0 to 1; null when nothing was answered. */
  score: number | null;
  /** A replay of this section is waiting or under way. */
  in_review: boolean;
  /**
   * The learner's mastery of the skills this section teaches or checks (BKT, `progress_levels_v2`), read now, not from a
   * pass. Sections that share skills share levels. Absent from a backend that does not send it yet; null when the
   * section targets no skills.
   */
  mastery?: SectionMastery | null;
}

/** One skill a section targets, with the learner's level on it (the report card's vocabulary). */
export interface SectionSkill {
  component_id: string;
  title: string;
  level: SkillLevel;
  /** The BKT estimate, 0 to 1; null before any evidence on this skill. */
  p_known: number | null;
}

/** A section's mastery: its weakest skill's level, and every skill it targets. */
export interface SectionMastery {
  level: SkillLevel;
  skills: SectionSkill[];
}

/** `GET /v1/instances/{id}/revisit-options`: what a learner coming back to the chapter can choose. */
export interface RevisitOptions {
  instance_id: string;
  state: "active" | "completed" | "abandoned";
  revision: number;
  sections: RevisitSection[];
  /** Below the pass mark or not attempted, in plan order (not counting one already being reviewed). */
  weak: RevisitSection[];
  /** Where the learner carries on; null on a completed chapter. */
  resume: { instance_node_id: string; step: number; title: string; nodes_done: number; nodes_total: number } | null;
  review_in_progress: boolean;
}

/** `POST /v1/instances/{id}/review`: replay `section_ids`, or `start_over` (which answers with the new instance). */
export interface ReviewBody {
  request_id: string;
  expected_revision: number;
  section_ids?: string[];
  start_over?: boolean;
}

/** `GET /v1/instances/{id}/report`. */
export interface ChapterReport {
  instance_id: string;
  chapter_id: string;
  completed: boolean;
  nodes_done: number;
  nodes_total: number;
  outcomes: Array<{ lo_id: string; code: string; title: string; status: string; mastered: boolean }>;
  keep_practising: Array<{ component_id: string; title: string; status: string; needs_adult_support: boolean }>;
  answers: { answered: number; correct: number };
}

export interface ActivityAttempt {
  id: string;
  attempted: boolean;
  not_attempted_reason: string | null;
  heard?: string;
}
