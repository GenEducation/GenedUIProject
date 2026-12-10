import { INGESTION_STAGES, type PartnerScreen } from "../types/sources";
import type { Subject } from "../store/usePartnerStore";

/** Working: re-read the chapter this often; after `WORKING_BACKOFF_AFTER_MS` of watching, this often. */
export const WORKING_POLL_MS = 4_000;
export const WORKING_SLOW_POLL_MS = 15_000;
export const WORKING_BACKOFF_AFTER_MS = 2 * 60_000;
/** GenEd problem: the chapter resumes by itself, so look now and then. */
export const PROBLEM_POLL_MS = 45_000;

/** How often to re-read a chapter in this state; null when nothing moves on its own (needs you, ready, live). */
export function pollIntervalMs(
  state: PartnerScreen,
  watchedMs: number,
): number | null {
  if (state === "working")
    return watchedMs >= WORKING_BACKOFF_AFTER_MS
      ? WORKING_SLOW_POLL_MS
      : WORKING_POLL_MS;
  if (state === "gened_problem") return PROBLEM_POLL_MS;
  return null;
}

export const PARTNER_STATE_LABELS: Record<PartnerScreen, string> = {
  working: "Working",
  needs_you: "Needs you",
  ready_to_publish: "Ready to publish",
  live: "Live",
  gened_problem: "GenEd problem",
};

export const GENED_PROBLEM_COPY =
  "GenEd is fixing this automatically; your work is saved.";

export interface ActionCopy {
  /** The card's title. */
  title: string;
  body: string;
  /** The button. */
  button: string;
}

/** What each `partner_actions` code says. Plain and short; one button each. */
export const ACTION_COPY: Record<string, ActionCopy> = {
  approve_questions: {
    title: "Review the questions",
    body: "Check the questions GenEd wrote, then approve.",
    button: "Review questions",
  },
  outcome_check: {
    title: "Review outcome decisions",
    body: "Review any outcomes, concepts or sections that still need a decision. GenEd will continue after they are resolved.",
    button: "Check outcomes",
  },
  review_pictures: {
    title: "Review the pictures",
    body: "Decide on the figures GenEd found.",
    button: "Review pictures",
  },
  confirm_pages: {
    title: "Confirm the left-out pages",
    body: "These pages look like the chapter's solutions.",
    button: "Confirm pages",
  },
  upload_clearer_pdf: {
    title: "Upload a clearer scan",
    body: "Some pages could not be read.",
    button: "Upload a clearer PDF",
  },
  upload_again: {
    title: "Upload the right pages",
    body: "The pages do not fit this chapter.",
    button: "Upload again",
  },
  fix_chapter_details: {
    title: "Check the chapter details",
    body: "Correct the book, number or title.",
    button: "Fix chapter details",
  },
  fix_edition_label: {
    title: "Check the edition",
    body: "Correct the book's edition.",
    button: "Fix edition",
  },
  fix_outcomes: {
    title: "Choose the learning outcomes",
    body: "Pick outcomes this chapter teaches.",
    button: "Change outcomes",
  },
  answer_questions: {
    title: "Answer a few questions",
    body: "Some concepts look alike. Tell us which are the same.",
    button: "Answer questions",
  },
  publish: {
    title: "Ready to publish",
    body: "Nothing reaches students until you publish.",
    button: "Publish",
  },
  resume: {
    title: "Stopped",
    body: "You stopped this chapter. Your work is saved; continue where it left off.",
    button: "Continue",
  },
  start: {
    title: "Ready to start",
    body: "Start when you are ready.",
    button: "Start",
  },
};

/** An action code this build does not know: a neutral card, never a crash. */
/** Every `partner_actions` code this build maps to a card (the unknown-code card below is only for a newer server). */
export const KNOWN_ACTION_CODES = Object.keys(ACTION_COPY);

export const UNKNOWN_ACTION_COPY: ActionCopy = {
  title: "Needs your attention",
  body: "Refresh to see what is needed.",
  button: "Refresh",
};

export function actionCopy(code: string): ActionCopy {
  return ACTION_COPY[code] ?? UNKNOWN_ACTION_COPY;
}

/** `prepare_release` is a legacy step: it reads as Working, with no button. */
export function visibleActions(subject: Pick<Subject, "partner_actions">) {
  return subject.partner_actions.filter((c) => c !== "prepare_release");
}

/** A needs-you chapter whose every action is hidden has nothing for the partner to press: it reads as Working. */
export function isEffectivelyWorking(
  subject: Pick<Subject, "partner_state" | "partner_actions">,
): boolean {
  return (
    subject.partner_state === "working" ||
    (subject.partner_state === "needs_you" &&
      visibleActions(subject).length === 0)
  );
}

/** The state to poll for, or null when the chapter waits on the partner (an action) or is done (ready, live). */
export function pollState(
  subject: Pick<Subject, "partner_state" | "partner_actions">,
): PartnerScreen | null {
  if (isEffectivelyWorking(subject)) return "working";
  if (subject.partner_state === "gened_problem") return "gened_problem";
  return null;
}

/** The stage a working chapter is on, as a partner reads it, and its percent. */
export function workingLine(subject: Pick<Subject, "state" | "progress">): {
  stage: string;
  percent: number | null;
} {
  const { progress } = subject;
  // The run itself is over (it reported for review) and GenEd is drafting the questions its checks asked for (ADR 0047):
  // the last run's "Saving everything 100%" would read as stuck.
  if (subject.state === "invalid" || subject.state === "ready") {
    return {
      stage: "Writing practice questions for your review",
      percent: null,
    };
  }
  if (subject.state === "failed")
    return { stage: "Trying again", percent: null }; // within its automatic retries
  if (!progress) return { stage: "Getting started", percent: null };
  const stage = INGESTION_STAGES[progress.stage]?.label ?? "Working";
  return { stage, percent: Math.floor(progress.percent) };
}
