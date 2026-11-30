"use client";

import { Button } from "@/components/ui/Button";
import { ArrowRight, Info, type LucideIcon } from "lucide-react";
import { PLACEMENT_GLYPHS, PlacementIcon } from "./PlacementIcon";
import { PlacementHeader } from "./PlacementHeader";
import { MomentArt } from "@/components/shared/MomentArt";
import { PLACEMENT_INTRO_ART } from "@/features/student/theme/momentArt";

/**
 * The first screen. Its whole job is to lower the stakes: mixed subjects,
 * several question types, a real (not sandbagged) time estimate, and one
 * plain warning that this sitting can't be paused once started — no score
 * preview, no "get them all right!" framing, no mention of difficulty.
 */
export function PlacementIntro({
  totalItems,
  subjects,
  grade,
  board,
  isStarting,
  onStart,
}: {
  totalItems: number;
  subjects: string[];
  grade: number | null;
  board: string | null;
  isStarting: boolean;
  onStart: () => void;
}) {
  // The bank's own pacing estimate is roughly 45 s an item; rounded to the
  // nearest 5 so it reads as the guess it is.
  const minutes = Math.max(5, Math.round((totalItems * 45) / 60 / 5) * 5);

  return (
    // Laid out by the room it actually gets (a container query, not the window): a phone card, a tablet, or the
    // whole white side of a wide screen. Narrow: one column, art on top, a full-width Start. From ~620px: the art
    // panel beside the content, stretched to its height. Wide: bigger type, the features in a row, the whole block
    // centred in the height so it doesn't hang at the top.
    <div className="@container/intro flex min-h-full flex-col px-5 py-6 @[560px]/intro:px-8 @[900px]/intro:px-12 @[900px]/intro:py-10">
      <div className="mx-auto flex w-full max-w-[1240px] flex-1 flex-col">
        <PlacementHeader />

        <div className="flex flex-1 flex-col justify-center pt-6 @[900px]/intro:py-10">
          <div className="grid grid-cols-1 gap-6 @[620px]/intro:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] @[620px]/intro:gap-8 @[1100px]/intro:gap-14">
            <div
              className="flex items-center justify-center rounded-3xl px-4 py-3 @[620px]/intro:py-8"
              style={{ background: "var(--pl-surface)" }}
            >
              {/* Rising stepping posts, a marble waiting at the start: let's find your step. */}
              <div className="w-[160px] @[420px]/intro:w-[210px] @[620px]/intro:w-full @[620px]/intro:max-w-[460px]">
                <MomentArt art={PLACEMENT_INTRO_ART} width={460} float style={{ width: "100%" }} />
              </div>
            </div>

            <div className="flex min-w-0 flex-col justify-center">
              <h3
                className="m-0 font-extrabold leading-tight text-[22px] @[900px]/intro:text-[30px] @[1240px]/intro:text-[34px]"
                style={{ color: "var(--pl-primary)", fontFamily: "var(--font-display)" }}
              >
                Let&apos;s find your current level
              </h3>
              <p
                className="mt-2 mb-0 max-w-[62ch] text-[14px] leading-relaxed @[900px]/intro:mt-3 @[900px]/intro:text-[16px]"
                style={{ color: "var(--pl-ink-mid)" }}
              >
                This test will help us understand what you already know
                {subjects.length ? ` across ${formatList(subjects)}` : " across all your subjects"}.
                You&apos;ll answer a few questions, and we&apos;ll use your responses to suggest the
                right learning path for you.
              </p>

              <ul className="mt-5 mb-0 grid list-none grid-cols-1 gap-3 p-0 @[900px]/intro:mt-7 @[1240px]/intro:grid-cols-3 @[1240px]/intro:gap-4">
                <Feature
                  icon={PLACEMENT_GLYPHS.subjects}
                  title="Mixed subjects"
                  subtitle="Questions from all your subjects"
                />
                <Feature
                  icon={PLACEMENT_GLYPHS.questions}
                  title="Multiple question types"
                  subtitle="MCQs, charts, maps, and more"
                />
                <Feature
                  icon={PLACEMENT_GLYPHS.time}
                  title={`Takes around ${minutes} minutes`}
                  subtitle="You can do it at your own pace"
                />
              </ul>

              <div
                className="mt-6 flex items-start gap-2.5 rounded-xl p-3.5 @[900px]/intro:mt-8 @[900px]/intro:p-4"
                style={{ background: "var(--pl-surface)" }}
              >
                <Info size={18} strokeWidth={2.2} aria-hidden="true" className="mt-0.5 shrink-0" style={{ color: "var(--pl-primary)" }} />
                <p className="m-0 text-[12.5px] leading-relaxed @[900px]/intro:text-[13.5px]" style={{ color: "var(--pl-ink-mid)" }}>
                  <span className="font-semibold" style={{ color: "var(--pl-ink)" }}>
                    Once you start, you&apos;ll need to complete the test in one go.
                  </span>{" "}
                  Make sure you&apos;re in a quiet place and have a stable internet connection.
                </p>
              </div>

              <div className="mt-6 flex flex-col-reverse gap-3 @[420px]/intro:flex-row @[420px]/intro:items-center @[420px]/intro:justify-between @[420px]/intro:gap-4">
                <span
                  className="text-center text-[11px] font-bold uppercase tracking-wider @[420px]/intro:text-left"
                  style={{ color: "var(--pl-ink-faint)" }}
                >
                  {grade ? `Grade ${grade}` : "—"} {board ? `· ${board}` : ""}
                </span>

                <Button
                  variant="primary"
                  size="lg"
                  loading={isStarting}
                  onClick={onStart}
                  className="w-full @[420px]/intro:w-auto"
                  trailingIcon={<ArrowRight size={18} strokeWidth={2.4} />}
                >
                  {isStarting ? "Getting ready" : "Start Test"}
                </Button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function Feature({ icon, title, subtitle }: { icon: LucideIcon; title: string; subtitle: string }) {
  return (
    <li className="flex items-center gap-3">
      <PlacementIcon icon={icon} />
      <div className="min-w-0">
        <p className="m-0 text-[13.5px] font-bold @[900px]/intro:text-[14.5px]" style={{ color: "var(--pl-ink)" }}>
          {title}
        </p>
        <p className="m-0 text-[12px] @[900px]/intro:text-[13px]" style={{ color: "var(--pl-ink-mid)" }}>
          {subtitle}
        </p>
      </div>
    </li>
  );
}

function formatList(items: string[]) {
  if (items.length === 1) return items[0];
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}
