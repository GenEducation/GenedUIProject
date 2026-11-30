import type { PlacementPhase } from "@/features/placement/store/usePlacementStore";

/**
 * Where a student is in onboarding. `checking` is "not known yet": nothing is drawn, but nothing that waits for
 * onboarding to end (hints, the parent invite, the streak modal) may show either.
 */
export type OnboardingStep = "welcome" | "name" | "tutor" | "placement" | "arrival" | "checking";

export interface StepFacts {
  hasProfile: boolean;
  hasName: boolean;
  /** Tutor step done: confirmed on this device, or a voice already saved on the profile. */
  voiceDone: boolean;
  placementEnabled: boolean;
  placementPhase: PlacementPhase;
  /** Onboarding was started on this device and its arrival screen hasn't been seen. */
  inProgress: boolean;
  welcomed: boolean;
}

/**
 * The one rule for the order: welcome → name → tutor → placement → arrival, then nothing.
 *
 * - A student with no name is new: welcome, then the name.
 * - Once named, the placement status decides whether onboarding is over. While it's unknown, a student who is already
 *   mid-onboarding keeps the trail up (at the tutor or placement stop); anyone else sees nothing until it's known, so
 *   a returning student never sees the trail flash.
 * - Placement is mandatory: the trail stays on it until the server says it's done (or that there is no test for this
 *   board and grade).
 */
export function deriveStep(f: StepFacts): OnboardingStep | null {
  if (!f.hasProfile) return null;
  if (!f.hasName) return f.welcomed ? "name" : "welcome";

  const placementDone = !f.placementEnabled || f.placementPhase === "unavailable";
  if (placementDone) {
    // A returning student is never sent back through onboarding; one mid-way finishes it (tutor, then arrival).
    if (!f.inProgress) return null;
    return f.voiceDone ? "arrival" : "tutor";
  }

  const known = f.placementPhase !== "idle" && f.placementPhase !== "checking";
  if (!known && !f.inProgress) return "checking";
  if (!f.voiceDone) return "tutor";
  return "placement";
}

/** Steps that draw the trail. */
export const TRAIL_STEPS: OnboardingStep[] = ["welcome", "name", "tutor", "placement", "arrival"];
