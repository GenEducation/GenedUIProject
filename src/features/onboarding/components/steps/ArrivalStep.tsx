"use client";

import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { useStudentStore } from "@/features/student/store/useStudentStore";
import { getStudentDisplayName, titleCase } from "@/features/student/utils/displayName";
import { ONBOARDING_ART } from "../../art";
import { StepFrame } from "./StepFrame";

/** The summit: onboarding is done. One button opens the dashboard, where they're free to explore. */
export function ArrivalStep({ onDone, titleId }: { onDone: () => void; titleId: string }) {
  const profile = useStudentStore((s) => s.studentProfile);
  const first = profile ? getStudentDisplayName(profile).split(/\s+/)[0] : "";
  const tutor = titleCase(profile?.ai_name || "Zoovi");
  return (
    <StepFrame
      layout="hero"
      art={ONBOARDING_ART.arrival}
      eyebrow="You made it"
      titleId={titleId}
      title={<>You&apos;re all set{first ? <>, <span className="citron-mark">{first}</span></> : null}!</>}
      lead={`${tutor} knows where to start with you. Pick a subject on your dashboard and your first chapter is one tap away.`}
    >
      <Button variant="primary" size="lg" className="mt-7 min-w-[240px] !rounded-full" onClick={onDone} trailingIcon={<ArrowRight size={18} strokeWidth={2.4} />} autoFocus>
        Go to my dashboard
      </Button>
    </StepFrame>
  );
}
