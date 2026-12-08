"use client";

/**
 * The one way a chapter's state looks, wherever it is shown: the row, the Report, Review & publish and the visual review all
 * use these, so "Needs you" or "GenEd problem" never looks like two different things.
 */
import {
  CheckCircle2,
  CircleDot,
  Loader2,
  PauseCircle,
  Rocket,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import type { Subject } from "../store/usePartnerStore";
import {
  GENED_PROBLEM_COPY,
  isEffectivelyWorking,
  PARTNER_STATE_LABELS,
  visibleActions,
} from "../utils/partnerLifecycle";

/** What the partner sees a chapter as: the backend's state, with a partner-stopped chapter told apart from Needs you. */
export type ChapterState = "working" | "needs_you" | "stopped" | "ready_to_publish" | "live" | "gened_problem";

export function chapterState(subject: Pick<Subject, "partner_state" | "partner_actions">): ChapterState {
  if (isEffectivelyWorking(subject)) return "working";
  if (subject.partner_state === "needs_you" && visibleActions(subject)[0] === "resume") return "stopped";
  return subject.partner_state;
}

export const STATE_MARK: Record<ChapterState, { icon: LucideIcon; label: string; tone: string; chip: string }> = {
  working: {
    icon: Loader2,
    label: PARTNER_STATE_LABELS.working,
    tone: "text-[#287624] motion-safe:animate-[spin_2.4s_linear_infinite]",
    chip: "bg-[#287624]/8 text-[#287624]",
  },
  needs_you: {
    icon: CircleDot,
    label: PARTNER_STATE_LABELS.needs_you,
    tone: "text-amber-600",
    chip: "bg-amber-100 text-amber-900",
  },
  stopped: {
    icon: PauseCircle,
    label: "Stopped",
    tone: "text-[#1D6315]/55",
    chip: "bg-[#1D6315]/6 text-[#1D6315]/70",
  },
  ready_to_publish: {
    icon: Rocket,
    label: PARTNER_STATE_LABELS.ready_to_publish,
    tone: "text-[#287624]",
    chip: "bg-[#287624]/8 text-[#287624]",
  },
  live: {
    icon: CheckCircle2,
    label: PARTNER_STATE_LABELS.live,
    tone: "text-emerald-600",
    chip: "bg-emerald-50 text-emerald-700",
  },
  gened_problem: {
    icon: Wrench,
    label: PARTNER_STATE_LABELS.gened_problem,
    tone: "text-amber-700",
    chip: "bg-amber-50 text-amber-800",
  },
};

/** The state's icon, sized for a line of text. */
export function StateIcon({ state, size = 14, className = "" }: { state: ChapterState; size?: number; className?: string }) {
  const { icon: Icon, tone } = STATE_MARK[state];
  return <Icon size={size} aria-hidden className={`shrink-0 ${tone} ${className}`} />;
}

/** A small pill with the state's icon and name, for a popup's header. */
export function StateChip({ subject }: { subject: Pick<Subject, "partner_state" | "partner_actions"> }) {
  const state = chapterState(subject);
  // An older backend sends no partner state: the popup simply goes without the chip.
  if (!STATE_MARK[state]) return null;
  const { label, chip } = STATE_MARK[state];
  return (
    <span
      data-chapter-state={state}
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-black ${chip}`}
    >
      <StateIcon state={state} size={12} className="!text-current" />
      {label}
    </span>
  );
}

/** GenEd is fixing something on its side: the same words and look wherever it shows, with nothing to press. */
export function GenedProblemNote({ compact = false }: { compact?: boolean }) {
  return (
    <div
      role="status"
      className={`flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 ${compact ? "p-3" : "px-4 py-3.5"}`}
    >
      <StateIcon state="gened_problem" size={compact ? 16 : 20} className="mt-0.5" />
      <div className="min-w-0">
        <p className={`${compact ? "text-sm" : "text-[15px]"} font-black text-[#1D6315]`}>
          {STATE_MARK.gened_problem.label}
        </p>
        <p className={`${compact ? "text-[11.5px]" : "text-[13px]"} text-[#1D6315]/70`}>{GENED_PROBLEM_COPY}</p>
      </div>
    </div>
  );
}

/**
 * The order rows are listed in, within a page: what waits on the partner first (needs you, then stopped, then ready to
 * publish), then what GenEd is doing, then what is live. The server's own order holds inside each group.
 */
export const ATTENTION_ORDER: ChapterState[] = [
  "needs_you",
  "stopped",
  "ready_to_publish",
  "working",
  "gened_problem",
  "live",
];

export function orderForAttention<T extends Pick<Subject, "partner_state" | "partner_actions">>(subjects: T[]): T[] {
  const rank = (s: T) => {
    const at = ATTENTION_ORDER.indexOf(chapterState(s));
    return at === -1 ? ATTENTION_ORDER.length : at;
  };
  return subjects
    .map((s, i) => ({ s, i }))
    .sort((a, b) => rank(a.s) - rank(b.s) || a.i - b.i)
    .map((x) => x.s);
}

/** How many chapters are in each state, in attention order, leaving out states with none. */
export function stateCounts(subjects: Pick<Subject, "partner_state" | "partner_actions">[]) {
  const counts = new Map<ChapterState, number>();
  for (const s of subjects) {
    const state = chapterState(s);
    if (STATE_MARK[state]) counts.set(state, (counts.get(state) ?? 0) + 1);
  }
  return ATTENTION_ORDER.filter((st) => counts.has(st)).map((state) => ({ state, count: counts.get(state)! }));
}

/** "2 need you", "1 GenEd problem": a count and its state, read as a phrase. */
export function countLabel(state: ChapterState, n: number): string {
  const words: Record<ChapterState, [string, string]> = {
    needs_you: ["needs you", "need you"],
    stopped: ["stopped", "stopped"],
    ready_to_publish: ["ready to publish", "ready to publish"],
    working: ["working", "working"],
    gened_problem: ["GenEd problem", "GenEd problems"],
    live: ["live", "live"],
  };
  return `${n} ${words[state][n === 1 ? 0 : 1]}`;
}
