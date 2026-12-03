import type { GuardianStatus } from "../../services/studentService";

/** The profile card that is waiting on the student, if any: it goes to the top of the page as "Needs you". */
export type NeedsYou = "guardian" | "school" | null;

/**
 * Guardian states where the next step is the student's: verify their parent's email, or invite a parent (none on
 * file, or the last one declined). Waiting for a parent to confirm or sign up is the parent's step, not the student's,
 * so it never nags here (the Guardian card still shows it, with a resend where there is one).
 */
const GUARDIAN_NEEDS_STUDENT: ReadonlySet<GuardianStatus["state"]> = new Set([
  "email_unverified",
  "no_parent_email",
  "declined",
]);

/**
 * Pick the one thing the profile should ask of the student first, in order: their guardian (their learning is shared
 * with a parent only through this), then their school. Nothing while either is still loading or unknown: a card that
 * jumps to the top a moment after the page appears is worse than none. The Zoovi bot is optional hardware, so it
 * never counts.
 */
export function pickNeedsYou({
  guardian,
  schoolLoading,
  schoolConnected,
  schoolPending,
}: {
  guardian: GuardianStatus | null;
  schoolLoading: boolean;
  schoolConnected: boolean;
  schoolPending: boolean;
}): NeedsYou {
  if (!guardian) return null; // not read yet (or the read failed): don't guess
  if (GUARDIAN_NEEDS_STUDENT.has(guardian.state)) return "guardian";
  if (!schoolLoading && !schoolConnected && !schoolPending) return "school";
  return null;
}

/** Where one setup step stands, for the header's setup meter. `optional`: not done, and doesn't count (the bot). */
export type SetupState = "done" | "waiting" | "todo" | "optional";
export interface SetupStep {
  key: "guardian" | "school" | "bot";
  label: string;
  state: SetupState;
  /** The card it scrolls to. */
  anchor: string;
}

/**
 * The profile's setup, for the header's meter: the guardian and the school count (waiting on someone else is not done
 * yet); the Zoovi bot is optional hardware, so it shows but only counts once paired. `null` while the guardian or the
 * school is still loading, so the count never jumps.
 */
export function setupSteps({
  guardian,
  schoolLoading,
  schoolConnected,
  schoolPending,
  bots,
}: {
  guardian: GuardianStatus | null;
  schoolLoading: boolean;
  schoolConnected: boolean;
  schoolPending: boolean;
  /** Paired bots; `null` while loading or if they couldn't be read. */
  bots: number | null;
}): { steps: SetupStep[]; done: number; total: number } | null {
  if (!guardian || schoolLoading) return null;
  const guardianState: SetupState =
    guardian.state === "linked"
      ? "done"
      : guardian.state === "awaiting_parent_confirmation" || guardian.state === "awaiting_parent_registration"
        ? "waiting"
        : "todo";
  const steps: SetupStep[] = [
    { key: "guardian", label: "Guardian", state: guardianState, anchor: PROFILE_ANCHOR.guardian },
    { key: "school", label: "School", state: schoolConnected ? "done" : schoolPending ? "waiting" : "todo", anchor: PROFILE_ANCHOR.school },
    { key: "bot", label: "Zoovi bot", state: bots && bots > 0 ? "done" : "optional", anchor: PROFILE_ANCHOR.bot },
  ];
  const counted = steps.filter((s) => s.state !== "optional");
  return { steps, done: counted.filter((s) => s.state === "done").length, total: counted.length };
}

/** The ids of the cards the setup meter scrolls to. */
export const PROFILE_ANCHOR = { guardian: "profile-guardian", school: "profile-school", bot: "profile-bot" } as const;
