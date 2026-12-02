"use client";

import { Button } from "@/components/ui/Button";
import { ArrowRight, Info, type LucideIcon } from "lucide-react";
import { PLACEMENT_GLYPHS, PlacementIcon } from "./PlacementIcon";

/**
 * The card before the test starts (its headline, art and time sit beside it, in onboarding's story column). Its whole
 * job is to lower the stakes: mixed subjects, several question types, no timer, and one plain ask to finish in one
 * sitting. No score preview, no "get them all right!" framing, no mention of difficulty.
 */
export function PlacementIntro({
  subjects,
  grade,
  board,
  isStarting,
  onStart,
}: {
  subjects: string[];
  grade: number | null;
  board: string | null;
  isStarting: boolean;
  onStart: () => void;
}) {
  const level = [grade ? `Grade ${grade}` : null, board].filter(Boolean).join(" · ");
  return (
    <div className="flex flex-col">
      <p className="m-0 text-sm font-bold text-ink">What to expect</p>
      <ul className="m-0 mt-4 flex list-none flex-col gap-4 p-0">
        <Feature
          icon={PLACEMENT_GLYPHS.subjects}
          title="Mixed subjects"
          subtitle={subjects.length ? formatList(subjects) : "Questions from all your subjects"}
        />
        <Feature icon={PLACEMENT_GLYPHS.questions} title="Different question types" subtitle="Multiple choice, charts, maps and more" />
        <Feature icon={PLACEMENT_GLYPHS.time} title="No timer" subtitle="Take the time you need on each question" />
      </ul>

      <div className="mt-6 flex items-start gap-2.5 rounded-[var(--radius-control)] bg-canvas p-3.5">
        <Info size={18} strokeWidth={2.2} aria-hidden="true" className="mt-0.5 shrink-0 text-primary" />
        <p className="m-0 text-sm leading-relaxed text-ink-mid">
          Try to finish in one sitting. Find a quiet spot with good internet.
        </p>
      </div>

      <Button
        size="lg"
        fullWidth
        loading={isStarting}
        onClick={onStart}
        className="mt-6"
        trailingIcon={<ArrowRight size={18} strokeWidth={2.4} />}
      >
        {isStarting ? "Getting ready" : "Start the test"}
      </Button>
      {level ? <p className="m-0 mt-3 text-center text-xs text-muted">Questions for {level}</p> : null}
    </div>
  );
}

function Feature({ icon, title, subtitle }: { icon: LucideIcon; title: string; subtitle: string }) {
  return (
    <li className="flex items-center gap-3">
      <PlacementIcon icon={icon} />
      <div className="min-w-0">
        <p className="m-0 text-[15px] font-bold text-ink">{title}</p>
        <p className="m-0 text-sm text-ink-mid">{subtitle}</p>
      </div>
    </li>
  );
}

function formatList(items: string[]) {
  if (items.length === 1) return items[0];
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}
