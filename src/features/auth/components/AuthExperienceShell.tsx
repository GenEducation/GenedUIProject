"use client";

import { useEffect, type ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, Check } from "lucide-react";

import { ZooviLogo } from "@/components/shared/ZooviLogo";
import { preloadStudyDeck } from "@/components/shared/loaders/StudyDeck/studyObjects";

type ExperienceKind = "login" | "parent" | "educator";

interface AuthExperienceShellProps {
  kind: ExperienceKind;
  formTitle: string;
  formSubtitle: string;
  storyTitle: string;
  storyBody: string;
  backHref: string;
  backLabel: string;
  image: {
    src: string;
    alt: string;
    width: number;
    height: number;
  };
  benefits?: readonly string[];
  children: ReactNode;
}

const PANEL_STYLES: Record<ExperienceKind, { grid: string; image: string; content: string }> = {
  login: {
    grid: "lg:grid-cols-[minmax(0,1.08fr)_minmax(500px,0.92fr)]",
    image: "object-contain object-center px-8 pb-4 pt-2 md:px-14 lg:px-16",
    content: "max-w-[500px]",
  },
  parent: {
    grid: "lg:grid-cols-[minmax(390px,0.82fr)_minmax(620px,1.18fr)]",
    image: "object-cover object-[76%_center]",
    content: "max-w-[860px]",
  },
  educator: {
    grid: "lg:grid-cols-[minmax(360px,1fr)_minmax(590px,1fr)] xl:grid-cols-[minmax(0,1.16fr)_minmax(650px,0.84fr)]",
    image: "object-cover object-center",
    content: "max-w-[880px]",
  },
};

/**
 * Desktop/tablet auth and invite frame. The story panel uses the exact product
 * renders from the marketing site; the task panel remains ordinary HTML so
 * authentication and form controls stay fast, accessible and testable.
 */
export function AuthExperienceShell({
  kind,
  formTitle,
  formSubtitle,
  storyTitle,
  storyBody,
  backHref,
  backLabel,
  image,
  benefits = [],
  children,
}: AuthExperienceShellProps) {
  const styles = PANEL_STYLES[kind];
  const isEducator = kind === "educator";

  useEffect(() => {
    if (kind !== "login") return;
    const timer = setTimeout(preloadStudyDeck, 800);
    return () => clearTimeout(timer);
  }, [kind]);

  const navigation = (
    <>
      <Link href="/" aria-label="Zoovi home" className="transition-opacity hover:opacity-80">
        <ZooviLogo height={38} priority />
      </Link>
      <Link
        href={backHref}
        className="inline-flex items-center gap-2 text-sm font-bold text-[#287624] transition-colors hover:text-[#1D6315] hover:underline"
      >
        <ArrowLeft size={17} aria-hidden />
        {backLabel}
      </Link>
    </>
  );

  return (
    <main className="auth-canvas min-h-dvh text-[#173E1A]">
      {!isEducator ? (
        <header className="mx-auto flex h-[72px] w-full max-w-[1600px] items-center justify-between px-5 sm:px-8 lg:h-[82px] lg:px-10">
          {navigation}
        </header>
      ) : null}

      <div
        className={`relative mx-auto grid w-[calc(100%-2rem)] max-w-[1600px] items-stretch overflow-hidden rounded-[24px] border border-[#1D6315]/10 bg-white/95 shadow-[0_22px_65px_-34px_rgba(29,99,21,0.42)] backdrop-blur-xl md:w-[calc(100%-3rem)] md:rounded-[28px] ${styles.grid} ${
          isEducator ? "my-2 lg:h-[calc(100dvh-16px)] lg:min-h-[700px] lg:max-h-[920px] lg:grid-rows-[minmax(0,1fr)]" : ""
        }`}
      >
        {isEducator ? (
          <header className="absolute inset-x-0 top-0 z-30 flex h-16 items-center justify-between px-5 sm:px-8 lg:px-10">
            {navigation}
          </header>
        ) : null}

        <aside className={`relative hidden min-h-[350px] overflow-hidden border-b border-[#287624]/10 bg-[#EDF3DF] md:grid md:grid-cols-[1.05fr_0.95fr] lg:h-full lg:min-h-0 lg:grid-cols-1 lg:grid-rows-[auto_1fr] lg:border-b-0 lg:border-r ${isEducator ? "pt-16" : ""}`}>
          <div className="relative z-10 p-8 lg:p-10 xl:p-12">
            <h2 className="max-w-[680px] text-balance text-3xl font-bold leading-[1.08] tracking-[-0.025em] text-[#1D6315] lg:text-[clamp(2.35rem,3.4vw,4.4rem)]">
              {storyTitle}
            </h2>
            <p className="mt-4 max-w-xl text-base font-semibold leading-relaxed text-[#3B5533]/70 lg:text-lg">
              {storyBody}
            </p>

            {benefits.length ? (
              <ul className="mt-7 grid max-w-xl gap-2.5" aria-label="Benefits">
                {benefits.map((benefit) => (
                  <li
                    key={benefit}
                    className="flex items-center gap-3 rounded-2xl border border-white/70 bg-white/75 px-4 py-3 text-sm font-bold text-[#244D27] shadow-[0_8px_24px_-20px_rgba(29,99,21,0.5)] backdrop-blur-sm"
                  >
                    <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-[#E0F0B7] text-[#287624]">
                      <Check size={15} strokeWidth={3} aria-hidden />
                    </span>
                    {benefit}
                  </li>
                ))}
              </ul>
            ) : null}
          </div>

          <div className="relative min-h-[240px] lg:min-h-0">
            <Image
              src={image.src}
              alt={image.alt}
              fill
              sizes="(max-width: 1023px) 45vw, 44vw"
              className={styles.image}
              priority
            />
            <div className="pointer-events-none absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-[#EDF3DF] to-transparent" />
          </div>
        </aside>

        <section className={`flex min-h-0 flex-col bg-white/95 ${isEducator ? "pt-16" : ""}`}>
          {/* The educator card is viewport-height on desktop, so its form scrolls inside this region (below the
              absolute header) instead of being clipped by the card's overflow-hidden when errors make it taller. */}
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
            <div
              className={`mx-auto w-full px-5 py-7 sm:px-8 sm:py-9 ${
                isEducator ? "lg:px-8 lg:pb-6 lg:pt-2 xl:px-10" : "lg:px-10 lg:py-10 xl:px-12"
              } ${styles.content}`}
            >
              <div className={isEducator ? "mb-3 border-b border-[#1D6315]/8 pb-3" : "mb-7 border-b border-[#1D6315]/8 pb-6"}>
                <h1 className={`font-bold leading-tight tracking-[-0.025em] text-[#1D6315] ${isEducator ? "text-3xl" : "text-3xl sm:text-4xl"}`}>
                  {formTitle}
                </h1>
                <p className={`${isEducator ? "mt-1 text-sm" : "mt-2 text-base"} font-medium leading-relaxed text-[#3B5533]/65`}>{formSubtitle}</p>
              </div>
              {children}
            </div>
          </div>
          {!isEducator ? (
            <footer className="shrink-0 border-t border-[#1D6315]/8 px-6 py-4 text-center text-xs font-medium text-[#3B5533]/45">
              &copy; {new Date().getFullYear()} GenEd. All rights reserved.
            </footer>
          ) : null}
        </section>
      </div>
    </main>
  );
}
