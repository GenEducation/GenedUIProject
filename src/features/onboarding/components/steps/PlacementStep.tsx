"use client";

import { Loader2 } from "lucide-react";
import { PlacementContent } from "@/features/placement/components/PlacementContent";
import { usePlacementStore } from "@/features/placement/store/usePlacementStore";
import { Button } from "@/components/ui/Button";
import { ERROR_ART, PLACEMENT_INTRO_ART } from "@/features/student/theme/momentArt";
import { OnboardingBody } from "../OnboardingLayout";
import { ArrivalStep } from "./ArrivalStep";

const TITLE = (
  <>
    Let&apos;s find your <mark className="zv-mark">level</mark>
  </>
);

/**
 * "Find your level": the placement test inside onboarding. It's mandatory, so nothing here leaves it; the server
 * resumes an attempt wherever it stopped.
 *
 * - Before it starts (and while the status call is out): the story column beside a card with what to expect.
 * - Questions: one full-width card, no story, so the questions get the room.
 * - An error: the story column says what went wrong, the card offers Try again.
 * - Finished: straight to the finish screen, with what the test covered, so there's one ending, not two.
 */
export function PlacementStep({ studentId, titleId, onArrived }: { studentId: string; titleId: string; onArrived: () => void }) {
  const phase = usePlacementStore((s) => s.phase);
  const subjects = usePlacementStore((s) => s.subjects);
  const totalItems = usePlacementStore((s) => s.totalItems);
  const startedAt = usePlacementStore((s) => s.startedAt);
  const completedAt = usePlacementStore((s) => s.completedAt);
  const finish = usePlacementStore((s) => s.finish);
  const errorMessage = usePlacementStore((s) => s.errorMessage);
  const reset = usePlacementStore((s) => s.reset);

  if (phase === "complete") {
    return (
      <ArrivalStep
        titleId={titleId}
        stats={{ subjects: subjects.length, questions: totalItems, startedAt, completedAt }}
        onDone={() => {
          // Both together: onboarding is over on this device, and the test is closed.
          onArrived();
          finish();
        }}
      />
    );
  }

  const minutes = Math.max(5, Math.round((totalItems * 45) / 60 / 5) * 5);
  const lead = totalItems
    ? `About ${minutes} minutes and ${totalItems} questions, so every lesson starts at the right place for you.`
    : "A short test, so every lesson starts at the right place for you.";

  if (phase === "idle" || phase === "checking") {
    return (
      <OnboardingBody titleId={titleId} width="md" art={PLACEMENT_INTRO_ART} title={TITLE} lead={lead}>
        <p className="m-0 flex items-center justify-center gap-2 py-10 text-sm text-ink-mid">
          <Loader2 size={18} className="animate-spin" aria-hidden /> Getting your test ready…
        </p>
      </OnboardingBody>
    );
  }

  if (phase === "error") {
    return (
      <OnboardingBody
        titleId={titleId}
        art={ERROR_ART}
        title="We couldn't load your test"
        lead={errorMessage || "Check your internet and try again."}
      >
        {/* Back to "not checked": the onboarding flow checks the status again straight away. */}
        <Button size="lg" fullWidth onClick={reset} autoFocus>
          Try again
        </Button>
      </OnboardingBody>
    );
  }

  if (phase === "intro") {
    return (
      <OnboardingBody titleId={titleId} width="md" art={PLACEMENT_INTRO_ART} title={TITLE} lead={lead}>
        <PlacementContent studentId={studentId} subjects={subjects} />
      </OnboardingBody>
    );
  }

  return (
    <OnboardingBody titleId={titleId} width="full" title="Find your level">
      <PlacementContent studentId={studentId} subjects={subjects} />
    </OnboardingBody>
  );
}
