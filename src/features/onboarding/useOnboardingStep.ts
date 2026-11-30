"use client";

import { useStudentStore } from "@/features/student/store/useStudentStore";
import { usePlacementStore } from "@/features/placement/store/usePlacementStore";
import { PLACEMENT_ENABLED } from "@/features/placement/placementEnabled";
import { useOnboardingStore } from "./store/useOnboardingStore";
import { deriveStep, type OnboardingStep } from "./onboardingStep";

/** The current onboarding step for the signed-in student (null: onboarding is over, or there's no student). */
export function useOnboardingStep(): OnboardingStep | null {
  const profile = useStudentStore((s) => s.studentProfile);
  const placementPhase = usePlacementStore((s) => s.phase);
  const facts = useOnboardingStore((s) => (profile?.user_id ? s.users[profile.user_id] : undefined));
  const welcomed = useOnboardingStore((s) => s.welcomed);
  return deriveStep({
    hasProfile: !!profile?.user_id,
    hasName: !!profile?.name,
    voiceDone: !!facts?.voiceConfirmed || !!profile?.tutor_voice,
    placementEnabled: PLACEMENT_ENABLED,
    placementPhase,
    inProgress: !!facts?.inProgress,
    welcomed,
  });
}

/** True while anything of onboarding is (or may be) on screen: what hints and pop-ups wait for. */
export function useIsOnboarding(): boolean {
  return useOnboardingStep() !== null;
}
