import {
  INGESTION_STAGES,
  type IngestionCount,
  type IngestionStage,
  type SourceProgress,
  type SourceReleaseRef,
  type SourceState,
} from "../types/sources";

/** Who does a stage's work: the AI model (its output is a proposal you review) or fixed rules in Zoovi's code. */
export type StageKind = "ai" | "automatic";

/** What each stage does, who does it, and which counts it produces. Mirrors `gened_ingestion.pipeline.run`. */
export const STAGE_DETAILS: Record<
  IngestionStage,
  { kind: StageKind; does: string; counts: IngestionCount[] }
> = {
  render: {
    kind: "automatic",
    does: "Turns each page of your PDF into an image.",
    counts: ["pages"],
  },
  read_pages: {
    kind: "ai",
    does: "Reads the text, headings, exercises and figures on every page.",
    counts: ["unreadable_pages"],
  },
  components: {
    kind: "ai",
    does: "Proposes the key concepts the chapter teaches.",
    counts: ["components"],
  },
  reconcile: {
    kind: "automatic",
    does: "Matches each concept against concepts Zoovi already has, so nothing is duplicated.",
    counts: ["components_new", "components_matched"],
  },
  questions: {
    kind: "ai",
    does: "Extracts the chapter's questions and answers; a second, independent check verifies every answer key.",
    counts: [
      "questions",
      "questions_computed",
      "question_variants",
      "questions_skipped",
      "questions_removed",
      "misconceptions",
    ],
  },
  figures: {
    kind: "ai",
    does: "Finds the textbook's figures and what each one is for.",
    counts: ["figure_groups"],
  },
  lesson: {
    kind: "automatic",
    does: "Builds the lesson plan and checks the whole chapter against Zoovi's publishing rules.",
    counts: [
      "lesson_nodes",
      "plan_steps",
      "questions_held",
      "violations",
      "warnings",
    ],
  },
  visuals: {
    kind: "ai",
    does: "Draws Zoovi's own teaching visuals for the lesson.",
    counts: [],
  },
  submit: {
    kind: "automatic",
    does: "Saves the result and sends it to you for review.",
    counts: [],
  },
};

export const COUNT_LABELS: Record<IngestionCount, string> = {
  pages: "pages",
  unreadable_pages: "unreadable",
  model_calls: "AI requests",
  sections: "sections",
  components: "concepts proposed",
  components_new: "new concepts",
  components_matched: "matched existing concepts",
  questions: "questions",
  questions_computed: "answer keys computed",
  question_variants: "number variants",
  questions_skipped: "questions skipped",
  questions_removed: "removed by the answer check",
  questions_held: "waiting on a redrawn picture",
  misconceptions: "common mistakes",
  figure_groups: "figures found",
  lesson_nodes: "lesson steps",
  plan_steps: "steps in the plan",
  violations: "problems blocking publishing",
  warnings: "warnings",
};

/** Counts that mean something needs the partner's attention when above zero. */
export const ATTENTION_COUNTS: ReadonlySet<IngestionCount> = new Set([
  "unreadable_pages",
  "questions_held",
  "violations",
]);

export type StepStatus =
  | "done"
  | "current"
  | "stopped"
  | "waiting"
  | "pending"
  | "not_reached"
  | "skipped";

export interface PathStep {
  stage: IngestionStage;
  label: string;
  kind: StageKind;
  does: string;
  status: StepStatus;
  startedAt: string | null;
  counts: { name: IngestionCount; value: number }[];
  /** "12 of 36 pages" while the stage is counting its units. */
  unitLine: string | null;
}

const ORDER = Object.keys(INGESTION_STAGES) as IngestionStage[];

/**
 * Every stage of the run as a step: finished, running, where a run stopped, or still to come. Before a run
 * reports, every stage is pending. A run without visuals (8 steps) leaves `visuals` out.
 */
export function pathSteps(
  state: SourceState,
  reported: SourceProgress | null,
): PathStep[] {
  // A queued run has not begun: what progress there is belongs to the previous run.
  const progress = state === "queued" ? null : reported;
  const stages =
    progress && progress.steps < ORDER.length
      ? ORDER.filter((s) => s !== "visuals")
      : ORDER;
  const at = progress ? stages.indexOf(progress.stage) : -1;
  const finished = state === "ready" || state === "invalid";
  return stages.map((stage, i) => {
    let status: StepStatus = "pending";
    if (progress && at >= 0) {
      if (i < at || (i === at && finished)) status = "done";
      // review_needed paused for the partner's answers: waiting on them, not a failure.
      else if (i === at)
        status =
          state === "running"
            ? "current"
            : state === "review_needed"
              ? "waiting"
              : "stopped";
      else if (state === "review_needed") status = "pending";
      else if (state !== "running" && state !== "queued")
        status = finished ? "done" : "not_reached";
    }
    // A run that cannot pass draws no visuals (the costliest step); it never reports the stage.
    if (
      stage === "visuals" &&
      state === "invalid" &&
      !progress?.stage_started_at?.visuals
    )
      status = "skipped";
    const detail = STAGE_DETAILS[stage];
    const counts = detail.counts
      .map((name) => ({ name, value: progress?.counts?.[name] }))
      .filter(
        (c): c is { name: IngestionCount; value: number } =>
          typeof c.value === "number",
      );
    const counting =
      status === "current" &&
      progress &&
      progress.stage === stage &&
      progress.total > 0;
    const unit = INGESTION_STAGES[stage].unit;
    return {
      stage,
      label: INGESTION_STAGES[stage].label,
      kind: detail.kind,
      does: detail.does,
      status,
      startedAt: progress?.stage_started_at?.[stage] ?? null,
      counts,
      unitLine: counting
        ? `${Math.min(progress.done, progress.total)} of ${progress.total}${unit ? ` ${unit}` : ""}`
        : null,
    };
  });
}

export type Milestone = {
  key: string;
  label: string;
  at: string | null;
  status: "done" | "current" | "pending" | "problem";
  note?: string;
};

/**
 * The milestones around the run: uploaded, queued, picked up, staged for review, published. The stages in
 * between come from `pathSteps`.
 */
export function milestones(input: {
  state: SourceState;
  created_at: string;
  queued_at: string | null;
  started_at: string | null;
  finished_at: string | null;
  release: SourceReleaseRef | null;
}): { before: Milestone[]; after: Milestone[] } {
  const { state, release } = input;
  const ran =
    input.started_at !== null && state !== "queued" && state !== "registered";
  const before: Milestone[] = [
    {
      key: "uploaded",
      label: "PDF uploaded and checked",
      at: input.created_at,
      status: "done",
    },
    {
      key: "queued",
      label: "Waiting in line",
      at: input.queued_at,
      status:
        state === "queued"
          ? "current"
          : input.queued_at || ran
            ? "done"
            : "pending",
    },
    {
      key: "started",
      label: "Picked up for processing",
      at: ran ? input.started_at : null,
      status: ran ? "done" : "pending",
    },
  ];
  const reviewNote: Record<SourceReleaseRef["state"], string> = {
    staging: "Being saved for review",
    ready:
      "Waiting for your review — nothing reaches students until you publish",
    blocked: "Did not pass the server's checks; see the report",
    published: "Published",
    abandoned: "Replaced by a later run",
  };
  const after: Milestone[] = [
    {
      key: "review",
      label: "Sent for your review",
      at: release?.staged_at ?? null,
      status: !release
        ? "pending"
        : release.state === "blocked"
          ? "problem"
          : release.state === "published"
            ? "done"
            : "current",
      note: release
        ? reviewNote[release.state]
        : state === "review_needed"
          ? "Waiting on your answers before it can continue"
          : undefined,
    },
    {
      key: "published",
      label: "Live for students",
      at: release?.published_at ?? null,
      status: release?.state === "published" ? "done" : "pending",
    },
  ];
  return { before, after };
}

/** "13 Oct, 09:04" in the viewer's locale. */
export function shortTime(iso: string | null): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleString(undefined, {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** "4 min" / "1 h 12 min" between two instants; null when either is missing. */
export function elapsed(
  fromIso: string | null,
  toIso: string | null,
): string | null {
  if (!fromIso || !toIso) return null;
  const ms = new Date(toIso).getTime() - new Date(fromIso).getTime();
  if (!Number.isFinite(ms) || ms < 0) return null;
  const min = Math.round(ms / 60_000);
  if (min < 1) return "under a minute";
  if (min < 60) return `${min} min`;
  return `${Math.floor(min / 60)} h ${min % 60} min`;
}

/** Why a printed question was removed, in plain words. */
export function removedReason(reason: string): string {
  if (reason === "answer_check_disagreed")
    return "Zoovi's answer check couldn't confirm the answer (often a picture question)";
  if (reason === "not_machine_scorable" || reason === "needs_a_concept")
    return "An open question: give the exact answers to accept";
  return "Zoovi couldn't mark it automatically";
}
