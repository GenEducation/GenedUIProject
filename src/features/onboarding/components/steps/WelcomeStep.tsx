"use client";

import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { ONBOARDING_ART } from "../../art";
import { StepFrame } from "./StepFrame";

/** The first stop: what's about to happen, in one breath, and a way in. */
export function WelcomeStep({ onNext, titleId }: { onNext: () => void; titleId: string }) {
  return (
    <StepFrame
      layout="hero"
      art={ONBOARDING_ART.welcome}
      eyebrow="Welcome to Zoovi"
      titleId={titleId}
      title={<>Let&apos;s set up your <span className="citron-mark">camp</span></>}
      lead="Three quick stops: tell us your name, pick your tutor's voice, then a short test so every lesson starts at your level."
    >
      <Button variant="primary" size="lg" className="mt-7 min-w-[220px] !rounded-full" onClick={onNext} trailingIcon={<ArrowRight size={18} strokeWidth={2.4} />} autoFocus>
        Let&apos;s go
      </Button>
      <p className="m-0 mt-3 text-[12.5px] text-[var(--text-muted)]">Takes about 10 minutes.</p>
    </StepFrame>
  );
}
