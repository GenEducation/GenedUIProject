"use client";

import { useId, useRef } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { usePlacementStore } from "@/features/placement/store/usePlacementStore";
import type { OnboardingStep } from "../onboardingStep";
import { OnboardingHeader } from "./OnboardingLayout";
import { useFocusTrap } from "./useFocusTrap";
import { NameStep } from "./steps/NameStep";
import { TutorStep } from "./steps/TutorStep";
import { PlacementStep } from "./steps/PlacementStep";
import { ArrivalStep } from "./steps/ArrivalStep";

type TrailStep = Exclude<OnboardingStep, "checking">;

/**
 * Onboarding's whole screen: a full-page overlay over the student portal, drawn like the sign-in pages (see
 * OnboardingLayout). The top bar stays put; each step's body fades in under it.
 *
 * It owns focus while it's up and has no Escape: every step is needed, and the last one is the way out.
 */
export function OnboardingTrail({
  step,
  studentId,
  onArrived,
}: {
  step: TrailStep;
  studentId: string;
  onArrived: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const reduce = useReducedMotion();
  useFocusTrap(ref, true);
  // A finished test opens the finish screen inside the placement step: the top bar says so too.
  const testDone = usePlacementStore((s) => s.phase === "complete");

  return (
    <motion.div
      ref={ref}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      // `isolate`: the backdrop below sits at z-index -1, which must stay inside this overlay.
      className="fixed inset-0 z-[90] isolate overflow-y-auto bg-canvas text-ink"
      style={{ fontFamily: "var(--font-body)" }}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.3 } }}
    >
      {/* The sign-in pages' backdrop: a faint dot grid and a pale lime wash (globals.css). */}
      <div aria-hidden="true" className="zv-auth-bg" />
      <div className="flex min-h-full flex-col">
        <OnboardingHeader step={step === "placement" && testDone ? "arrival" : step} />
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={step}
            className="flex flex-1 flex-col"
            initial={reduce ? { opacity: 0 } : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
          >
            {step === "name" && <NameStep titleId={titleId} />}
            {step === "tutor" && <TutorStep titleId={titleId} />}
            {step === "placement" && <PlacementStep titleId={titleId} studentId={studentId} onArrived={onArrived} />}
            {step === "arrival" && <ArrivalStep titleId={titleId} onDone={onArrived} />}
          </motion.div>
        </AnimatePresence>
      </div>
    </motion.div>
  );
}
