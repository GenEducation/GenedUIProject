"use client";

import type { ReactNode } from "react";
import { ZooviLogo } from "@/components/shared/ZooviLogo";
import { MomentArt } from "@/components/shared/MomentArt";
import { PLACEMENT_ENABLED } from "@/features/placement/placementEnabled";
import type { MomentArtSrc } from "@/features/student/theme/momentArt";
import type { OnboardingStep } from "../onboardingStep";

/**
 * Onboarding's frame, built the same way as the sign-in and invite pages (features/auth/components/AuthLayout.tsx):
 * paper canvas with the faint dot grid, a slim top bar, then a story column (art standing on a Fredoka headline with
 * one word on the lime highlighter, and a short lead) beside one paper card. It differs from AuthLayout in two ways:
 * there is no way out (no back button or home link, since every step is needed), and the top bar's right side shows
 * where the student is ("Step 2 of 3").
 */

/** The steps a student counts. The finish screen isn't one: it's where they arrive. */
export const ONBOARDING_STEPS: { key: OnboardingStep; label: string }[] = [
  { key: "name", label: "You" },
  { key: "tutor", label: "Your tutor" },
  ...(PLACEMENT_ENABLED ? [{ key: "placement" as const, label: "Your level" }] : []),
];

const LOGO_HEIGHT = 30;

export function OnboardingHeader({ step }: { step: OnboardingStep }) {
  const done = step === "arrival";
  const index = done ? ONBOARDING_STEPS.length : Math.max(0, ONBOARDING_STEPS.findIndex((s) => s.key === step));
  const total = ONBOARDING_STEPS.length;
  const current = ONBOARDING_STEPS[index];
  const label = done ? "All done" : `Step ${index + 1} of ${total}`;

  return (
    <header className="relative mx-auto flex h-16 w-full max-w-[1200px] shrink-0 items-center justify-between gap-4 px-4 sm:px-8 lg:h-20">
      <ZooviLogo height={LOGO_HEIGHT} priority />
      <div className="flex items-center gap-3" aria-label={done ? "Setup complete" : `${label}: ${current?.label}`}>
        <p className="m-0 text-sm text-ink-mid" aria-hidden>
          <span className="font-bold text-ink">{label}</span>
          {!done && current ? <span className="hidden sm:inline"> · {current.label}</span> : null}
        </p>
        <ol aria-hidden className="m-0 flex list-none gap-1.5 p-0">
          {ONBOARDING_STEPS.map((s, i) => (
            <li
              key={s.key}
              className={`h-1.5 w-6 rounded-full transition-colors duration-500 sm:w-8 ${
                i < index ? "bg-ink" : i === index ? "bg-accent" : "bg-border"
              }`}
            />
          ))}
        </ol>
      </div>
    </header>
  );
}

const CARD_WIDTH = { sm: "lg:max-w-[460px]", md: "lg:max-w-[600px]" } as const;
const CARD = "rounded-[var(--radius-card)] border border-border bg-paper";

/**
 * One step's body.
 *
 * - `sm` / `md`: the story column beside a card (460px for short forms, 600px for the tutor's voices and the test
 *   intro). Desktop centres the two on each other; phones stack them, story first. `long` (a tall card, like the
 *   tutor's voices): the story starts at the top and stays in view while the card scrolls, as on the invite page.
 * - `full`: no story, one card filling the rest of the screen, for the test's questions. The headline stays for screen
 *   readers only. The card has a fixed height so the test can scroll its questions inside and keep Next in view.
 */
export function OnboardingBody({
  titleId,
  title,
  lead,
  art,
  width = "sm",
  long = false,
  children,
}: {
  titleId: string;
  title: ReactNode;
  lead?: ReactNode;
  art?: MomentArtSrc;
  width?: "sm" | "md" | "full";
  long?: boolean;
  children: ReactNode;
}) {
  if (width === "full") {
    return (
      <main className="relative mx-auto w-full max-w-[1200px] px-4 pb-4 sm:px-8 lg:pb-8">
        <h1 id={titleId} className="sr-only">
          {title}
        </h1>
        <div className={`${CARD} flex h-[calc(100dvh-5rem)] flex-col overflow-hidden lg:h-[calc(100dvh-7rem)]`}>{children}</div>
      </main>
    );
  }

  return (
    <main
      className={`relative mx-auto grid w-full max-w-[1200px] flex-1 grid-cols-[minmax(0,1fr)] gap-6 px-4 pb-12 pt-2 sm:px-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-16 lg:pb-16 lg:pt-4 ${
        long ? "lg:items-start" : "lg:content-center lg:items-center"
      }`}
    >
      <section aria-labelledby={titleId} className={long ? "lg:sticky lg:top-6 lg:pt-6" : undefined}>
        {art ? (
          // Small on phones so the form stays near the top; on wide screens capped by height so the headline and
          // lead still sit beside the card on a short laptop.
          <div className="mb-2 w-full max-w-[150px] sm:max-w-[200px] lg:max-w-[min(280px,32dvh)]">
            <MomentArt art={art} width={280} shadow={false} />
          </div>
        ) : null}
        <h1
          id={titleId}
          className="m-0 max-w-[14ch] text-balance text-[clamp(2.1rem,5vw,3.5rem)] leading-[1.05] tracking-[-0.01em] text-ink"
        >
          {title}
        </h1>
        {lead ? <p className="m-0 mt-3 max-w-md text-base leading-relaxed text-ink-mid sm:text-lg lg:mt-4">{lead}</p> : null}
      </section>

      <div className={`w-full lg:justify-self-end ${CARD_WIDTH[width]}`}>
        <div className={`${CARD} p-5 sm:p-8`}>{children}</div>
      </div>
    </main>
  );
}
