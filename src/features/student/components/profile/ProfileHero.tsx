"use client";

import { Check, CircleDashed, Clock3, Pencil, Sparkles } from "lucide-react";
import type { StudentAvatarId } from "@/constants/studentAvatars";
import { StudentAvatar } from "../StudentAvatar";
import type { SetupState, SetupStep } from "./profilePriority";

interface ProfileHeroProps {
  name: string;
  gradeLine: string;
  tutorName: string;
  avatarId: StudentAvatarId;
  onEditAvatar: () => void;
  /** The setup meter (setupSteps); `null` while the guardian or school is still loading. */
  setup: { steps: SetupStep[]; done: number; total: number } | null;
}

const CHIP: Record<SetupState, { cls: string; Icon: typeof Check; note: string }> = {
  done: { cls: "bg-[var(--accent)] text-[var(--accent-ink)]", Icon: Check, note: "done" },
  waiting: { cls: "bg-[var(--warning-bg)] text-[var(--warning-ink)]", Icon: Clock3, note: "waiting" },
  todo: { cls: "bg-white text-[var(--text-mid)] ring-1 ring-inset ring-[var(--surface-border)]", Icon: CircleDashed, note: "to do" },
  optional: { cls: "border border-dashed border-[var(--text-muted)]/45 text-[var(--text-muted)]", Icon: CircleDashed, note: "optional" },
};

/**
 * Your setup, beside your name: how many of the connections that count are done (a segment each), and a chip per
 * step that takes you to its card. The bot shows, marked optional, but never counts against you.
 */
function SetupMeter({ setup }: { setup: NonNullable<ProfileHeroProps["setup"]> }) {
  const go = (anchor: string) => (event: React.MouseEvent<HTMLAnchorElement>) => {
    const el = document.getElementById(anchor);
    if (!el) return;
    event.preventDefault();
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  };
  const complete = setup.done === setup.total;
  return (
    <nav aria-label="Your setup" className="w-full sm:w-auto sm:min-w-[320px]">
      <div className="flex items-baseline justify-between gap-4">
        <p className="text-[13px] font-extrabold text-[var(--ink)]">Your setup</p>
        <p className="text-[13px] font-bold tabular-nums text-[var(--text-mid)]">
          {complete ? "All set" : `${setup.done} of ${setup.total} done`}
        </p>
      </div>
      <div aria-hidden className="mt-2 flex gap-1.5">
        {Array.from({ length: setup.total }, (_, i) => (
          <span
            key={i}
            className={`h-1.5 flex-1 rounded-full transition-colors duration-500 ${i < setup.done ? "bg-[var(--accent)]" : "bg-[rgb(29_99_21/0.14)]"}`}
          />
        ))}
      </div>
      <ul className="mt-3 flex flex-wrap gap-1.5">
        {setup.steps.map((step) => {
          const { cls, Icon, note } = CHIP[step.state];
          return (
            <li key={step.key}>
              <a
                href={`#${step.anchor}`}
                onClick={go(step.anchor)}
                className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1 text-[12.5px] font-bold transition-transform duration-200 hover:-translate-y-px focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary-ring)] motion-reduce:transition-none motion-reduce:hover:translate-y-0 ${cls}`}
              >
                <Icon size={13} strokeWidth={2.6} aria-hidden />
                {step.label}
                {step.state === "optional" && <span className="font-semibold">· optional</span>}
                <span className="sr-only">: {note}</span>
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/**
 * The page's header, straight on the page's paper (no card to sit half empty): the avatar on its plinth (the whole
 * avatar is the "change" button; it lifts and says so on hover), the name as the page's heading with the grade and
 * the AI tutor, and on the right your setup meter. Progress (streak, chapters) lives on the dashboard and the report
 * card, not here.
 */
export function ProfileHero({ name, gradeLine, tutorName, avatarId, onEditAvatar, setup }: ProfileHeroProps) {
  return (
    <header className="relative flex flex-col gap-5 py-1 sm:flex-row sm:items-center sm:justify-between sm:gap-8">
      {/* A citron glow tucked behind the avatar: the only warm light on the page. */}
      <div
        aria-hidden
        className="pointer-events-none absolute -left-20 -top-24 h-64 w-64 rounded-full bg-[radial-gradient(circle,rgb(217_242_121/0.4),transparent_68%)]"
      />
      <div className="relative flex min-w-0 items-center gap-4 sm:gap-6">
        {/* eslint-disable-next-line no-restricted-syntax -- the avatar itself is the control; Button has no avatar shape. */}
        <button
          type="button"
          onClick={onEditAvatar}
          aria-label="Change avatar"
          className="group/avatar relative flex-none rounded-full focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[rgb(166_207_8/0.55)]"
        >
          <span
            aria-hidden
            className="absolute left-[14%] right-[14%] -bottom-2 h-3 rounded-[50%] bg-[rgb(29_99_21/0.16)] blur-[5px] transition-transform duration-300 group-hover/avatar:scale-x-90 motion-reduce:transition-none"
          />
          <span className="relative block h-[76px] w-[76px] overflow-hidden rounded-full bg-[var(--paper)] ring-[3px] ring-[var(--accent)] ring-offset-[3px] ring-offset-[var(--canvas)] transition-transform duration-300 ease-out group-hover/avatar:-translate-y-1 motion-reduce:transition-none motion-reduce:group-hover/avatar:translate-y-0 sm:h-[88px] sm:w-[88px]">
            <StudentAvatar id={avatarId} size={92} />
            {/* On hover: say what clicking does. */}
            <span className="absolute inset-x-0 bottom-0 flex justify-center bg-gradient-to-t from-[rgb(29_99_21/0.82)] to-transparent pb-1.5 pt-5 text-[11px] font-extrabold text-white opacity-0 transition-opacity duration-200 group-hover/avatar:opacity-100 group-focus-visible/avatar:opacity-100">
              Change
            </span>
          </span>
          <span
            aria-hidden
            className="absolute -bottom-0.5 -right-0.5 flex h-7 w-7 items-center justify-center rounded-full border-2 border-[var(--canvas)] bg-[var(--accent)] text-[var(--ink)] shadow-[0_4px_12px_rgb(18_45_48/0.18)]"
          >
            <Pencil size={12} strokeWidth={2.4} />
          </span>
        </button>

        <div className="min-w-0">
          <h1
            className="truncate text-[28px] leading-tight text-[var(--ink)] sm:text-[34px]"
            style={{ fontFamily: "var(--font-display)", fontWeight: 600 }}
          >
            {name}
          </h1>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <p className="whitespace-nowrap text-[14px] font-semibold text-[var(--text-mid)] sm:text-[15px]">{gradeLine}</p>
            <p className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-[var(--soft-surface)] px-2.5 py-0.5 text-[12.5px] font-bold text-[var(--ink)]">
              <Sparkles size={13} className="text-[var(--primary)]" fill="currentColor" aria-hidden />
              AI Tutor: {tutorName}
            </p>
          </div>
        </div>
      </div>

      {setup && (
        <div className="relative">
          <SetupMeter setup={setup} />
        </div>
      )}
    </header>
  );
}
