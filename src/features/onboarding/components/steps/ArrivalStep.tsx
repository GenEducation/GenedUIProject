"use client";

import { TUTOR_NAME } from "@/constants/tutor";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { useStudentStore } from "@/features/student/store/useStudentStore";
import { getStudentDisplayName } from "@/features/student/utils/displayName";
import { ONBOARDING_ART } from "../../art";
import { OnboardingBody } from "../OnboardingLayout";


export interface TestStats {
  subjects: number;
  questions: number;
  startedAt: number | null;
  completedAt: number | null;
}

/**
 * A real client-side stopwatch (`completedAt - startedAt`, both stamped by the placement store), not an estimate.
 * Under a minute it reads in seconds, so a fast run doesn't floor to a stuck-looking "1 min".
 */
function formatElapsed(startedAt: number | null, completedAt: number | null): string | null {
  if (!startedAt || !completedAt) return null;
  const totalSeconds = Math.max(1, Math.round((completedAt - startedAt) / 1000));
  if (totalSeconds < 60) return `${totalSeconds} sec`;
  return `${Math.round(totalSeconds / 60)} min`;
}

/**
 * The finish: onboarding is done. Straight after the test it also shows what the test covered (never a score: the
 * test doesn't reveal correctness). One button opens the dashboard.
 */
export function ArrivalStep({ onDone, titleId, stats }: { onDone: () => void; titleId: string; stats?: TestStats }) {
  const profile = useStudentStore((s) => s.studentProfile);
  const first = profile ? getStudentDisplayName(profile).split(/\s+/)[0] : "";
  const tutor = TUTOR_NAME;
  const elapsed = stats ? formatElapsed(stats.startedAt, stats.completedAt) : null;
  const facts = stats
    ? [
        { label: "Subjects", value: String(stats.subjects) },
        { label: "Questions", value: String(stats.questions) },
        ...(elapsed ? [{ label: "Time", value: elapsed }] : []),
      ]
    : [];

  return (
    <OnboardingBody
      titleId={titleId}
      art={ONBOARDING_ART.arrival}
      title={
        <>
          {first ? (
            <>
              You&apos;re all set, <mark className="zv-mark">{first}</mark>!
            </>
          ) : (
            <>
              You&apos;re all <mark className="zv-mark">set</mark>!
            </>
          )}
        </>
      }
      lead={`${tutor} knows where to start with you. Pick a subject on your dashboard to begin.`}
    >
      {facts.length > 0 ? (
        <>
          <p className="m-0 text-sm font-bold text-ink">Test finished</p>
          <dl className="m-0 mb-6 mt-3 grid grid-cols-3 gap-3">
            {facts.map((f) => (
              <div key={f.label} className="rounded-[var(--radius-control)] bg-canvas px-3 py-2.5">
                <dt className="text-xs text-ink-mid">{f.label}</dt>
                <dd className="m-0 text-lg font-bold text-ink">{f.value}</dd>
              </div>
            ))}
          </dl>
        </>
      ) : (
        <p className="m-0 mb-6 text-base text-ink-mid">Your dashboard is ready.</p>
      )}
      <Button size="lg" fullWidth onClick={onDone} trailingIcon={<ArrowRight size={18} strokeWidth={2.4} />} autoFocus>
        Go to my dashboard
      </Button>
    </OnboardingBody>
  );
}
