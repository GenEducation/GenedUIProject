import type { RejectionReason } from "../../types/sources";

/** How often to look again while Zoovi is still writing questions. */
export const BANK_POLL_MS = 5000;
/** A queued run no worker has claimed after this long is called out: writing is likely switched off on the server. */
export const STUCK_AFTER_MIN = 5;
/** How long "Step done" shows before the next step that needs the partner opens. */
export const ADVANCE_AFTER_MS = 1400;
/** How long after the last change the partner's textbook answers save by themselves. */
export const AUTOSAVE_MS = 700;

/** Why a question is rejected: one tap each, so the label is short. */
export const REASONS: { value: RejectionReason; label: string }[] = [
  { value: "incorrect", label: "The answer is wrong" },
  { value: "ambiguous", label: "More than one answer could be right" },
  { value: "off_objective", label: "Doesn't test this part of the chapter" },
  { value: "too_easy", label: "Too easy" },
  { value: "too_hard", label: "Too hard for this grade" },
  { value: "duplicate", label: "Repeats another question" },
  { value: "unclear_language", label: "Unclear wording" },
  { value: "inappropriate", label: "Not suitable for students" },
  { value: "other", label: "Something else" },
];

/** Brand colours, named once. */
export const INK = "#1D6315";
export const GREEN = "#287624";
export const PAPER = "#F7F4EA";
