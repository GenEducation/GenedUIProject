"use client";

import { useEffect } from "react";
import { AnimatePresence } from "framer-motion";
import { useStudentStore } from "@/features/student/store/useStudentStore";
import { usePlacementStore } from "@/features/placement/store/usePlacementStore";
import { PLACEMENT_ENABLED } from "@/features/placement/placementEnabled";
import { useOnboardingStore } from "../store/useOnboardingStore";
import { useOnboardingStep } from "../useOnboardingStep";
import { OnboardingTrail } from "./OnboardingTrail";

/**
 * Runs onboarding for every /student page (mounted once in the student layout): it asks the server for the
 * placement status once the student has a name, and puts the trail up while any stop is left. One surface, one
 * step at a time; nothing else in the portal may show a pop-up while it's up (see useIsOnboarding).
 */
export function OnboardingFlow() {
  const profile = useStudentStore((s) => s.studentProfile);
  const studentId = profile?.user_id;
  const hasName = !!profile?.name;
  const placementPhase = usePlacementStore((s) => s.phase);
  const checkStatus = usePlacementStore((s) => s.checkStatus);
  const { setWelcomed, markInProgress, finishArrival } = useOnboardingStore();
  const step = useOnboardingStep();

  // The placement status, once there's a name to start a test for. "idle" means not asked yet (or a retry after an
  // error, which resets to idle), so this also re-asks after "Try again".
  useEffect(() => {
    if (!PLACEMENT_ENABLED || !studentId || !hasName || placementPhase !== "idle") return;
    void checkStatus(studentId);
  }, [studentId, hasName, placementPhase, checkStatus]);

  // From the first stop a student sees, the arrival screen is owed, even across a reload.
  useEffect(() => {
    if (!studentId) return;
    if (step === "welcome" || step === "name" || step === "tutor" || step === "placement") markInProgress(studentId);
  }, [step, studentId, markInProgress]);

  const showTrail = !!studentId && step !== null && step !== "checking";

  return (
    <AnimatePresence>
      {showTrail && (
        <OnboardingTrail
          key="onboarding-trail"
          step={step}
          studentId={studentId}
          onWelcomed={setWelcomed}
          onArrived={() => finishArrival(studentId)}
        />
      )}
    </AnimatePresence>
  );
}
