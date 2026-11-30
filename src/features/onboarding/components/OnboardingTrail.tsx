"use client";

import { useId, useRef } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ZooviLogo } from "@/components/shared/ZooviLogo";
import { STUDENT_COLORS as C } from "@/features/student/theme/colors";
import type { OnboardingStep } from "../onboardingStep";
import { TRAIL_STOPS, TrailMap } from "./TrailMap";
import { LevelMap } from "./LevelMap";
import { useFocusTrap } from "./useFocusTrap";
import { WelcomeStep } from "./steps/WelcomeStep";
import { NameStep } from "./steps/NameStep";
import { TutorStep } from "./steps/TutorStep";
import { PlacementStep } from "./steps/PlacementStep";
import { ArrivalStep } from "./steps/ArrivalStep";

type TrailStep = Exclude<OnboardingStep, "checking">;

/** The journey panel and the step side, the same at every stop (the map never jumps): a slim panel, so the step,
 * the placement test above all, gets most of the width. */
const PANEL_COLUMNS = "clamp(300px, 26%, 400px) minmax(0, 1fr)";

/**
 * Onboarding's whole screen, on the dashboard's own paper rather than a dimmed modal over it.
 *
 * - **Wide screens:** a split. On the left, a journey panel (soft green) with the stops as a game level map; on
 *   the right, the step itself on white, filling the height. The panel keeps one width at every stop, the test's
 *   included; the test's question columns follow the room on the right (container queries).
 * - **Phones:** the trail runs across the top and the step sits in a card under it, its moment standing on the
 *   card's top edge.
 *
 * It owns focus while it's up and has no Escape: every stop is needed, and the last one is the way out.
 */
export function OnboardingTrail({
  step,
  studentId,
  onWelcomed,
  onArrived,
}: {
  step: TrailStep;
  studentId: string;
  onWelcomed: () => void;
  onArrived: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const reduce = useReducedMotion();
  useFocusTrap(ref, true);

  const stopIndex = Math.max(0, TRAIL_STOPS.findIndex((s) => s.key === step));
  const isPlacement = step === "placement";
  // Wide: the test's board takes the whole side; every other stop gets a wide column and lays itself out in one or
  // two columns by the room it actually has (StepFrame's container query).
  // The test (intro included) takes the whole white side and its full height; its screens lay themselves out by
  // the room they get (container queries), so nothing sits in a narrow column with empty space round it.
  const width = isPlacement ? "lg:max-w-none" : "lg:max-w-[1180px]";

  return (
    <motion.div
      ref={ref}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      className="fixed inset-0 z-[90] overflow-y-auto lg:overflow-hidden"
      style={{
        background: `radial-gradient(60% 40% at 50% 0%, ${C.accent}22 0%, transparent 70%), ${C.canvas}`,
        fontFamily: "var(--font-body)",
      }}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={reduce ? { opacity: 0 } : { opacity: 0, y: 28, transition: { duration: 0.45, ease: [0.4, 0, 0.2, 1] } }}
    >
      <div className="flex min-h-full flex-col lg:grid lg:h-full lg:min-h-0" style={{ gridTemplateColumns: PANEL_COLUMNS }}>
        {/* Phones: logo and the trail across the top. */}
        <div className="flex flex-col items-center px-4 pt-4 lg:hidden">
          <div className="flex w-full items-center">
            <ZooviLogo height={30} priority />
          </div>
          <div className="mt-1 flex w-full justify-center">
            <TrailMap current={stopIndex} />
          </div>
        </div>

        {/* Wide screens: the journey panel. */}
        <aside
          className="relative hidden min-h-0 flex-col overflow-hidden px-8 py-8 lg:flex xl:px-10"
          style={{ background: `linear-gradient(165deg, ${C.softSurface} 0%, #F1F5DF 55%, ${C.canvas} 100%)`, borderRight: `1px solid ${C.border}` }}
        >
          <div className="self-start">
            <ZooviLogo height={32} priority />
          </div>
          <div className="relative mt-4 min-h-0 flex-1">
            <LevelMap current={stopIndex} />
          </div>
        </aside>

        {/* The step. */}
        <main className="flex flex-1 flex-col px-4 pb-8 lg:min-h-0 lg:overflow-y-auto lg:bg-white lg:p-0">
          <AnimatePresence mode="wait" initial={false}>
            <motion.section
              key={step}
              initial={reduce ? { opacity: 0 } : { opacity: 0, x: 40 }}
              animate={{ opacity: 1, x: 0 }}
              exit={reduce ? { opacity: 0 } : { opacity: 0, x: -40 }}
              transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
              className={[
                "@container/step relative mx-auto w-full rounded-[28px]",
                // Phone: a card under the trail.
                "max-w-[560px] border border-[var(--surface-border)] bg-white shadow-[0_28px_70px_-30px_rgb(29_99_21/0.45)]",
                isPlacement ? "mt-4 flex max-h-[calc(100dvh-170px)] flex-col overflow-hidden" : "mt-16",
                // The test's card takes more of a tablet's width than the other stops (its intro goes two-column).
                isPlacement ? "md:max-w-[760px]" : "",
                // Wide: no card, the step fills the white side, vertically centred.
                "lg:my-auto lg:rounded-none lg:border-0 lg:shadow-none lg:bg-transparent",
                isPlacement ? "lg:mt-0 lg:max-h-none lg:overflow-visible" : "lg:mt-auto lg:px-12 lg:py-14",
                isPlacement ? "lg:h-full" : "",
                width,
              ].join(" ")}
            >
              {step === "welcome" && <WelcomeStep titleId={titleId} onNext={onWelcomed} />}
              {step === "name" && <NameStep titleId={titleId} />}
              {step === "tutor" && <TutorStep titleId={titleId} />}
              {step === "placement" && <PlacementStep titleId={titleId} studentId={studentId} />}
              {step === "arrival" && <ArrivalStep titleId={titleId} onDone={onArrived} />}
            </motion.section>
          </AnimatePresence>
        </main>
      </div>
    </motion.div>
  );
}
