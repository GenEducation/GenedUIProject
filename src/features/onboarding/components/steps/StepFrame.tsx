"use client";

import { MomentArt } from "@/components/shared/MomentArt";
import type { MomentArtSrc } from "@/features/student/theme/momentArt";
import { STUDENT_COLORS as C } from "@/features/student/theme/colors";

/**
 * A trail stop's body, shared so every stop reads as one family. Three shapes, by the room it has:
 *
 * - **Phone:** centred in a card, the moment standing on the card's top edge.
 * - **Wide, but narrow step side:** left-aligned, the moment over the heading.
 * - **Wide step side (880px+ of its own width):** two columns. `form` stops (name, tutor) put the moment and heading on the left and
 *   the fields on the right; `hero` stops (welcome, arrival) put the words and button on the left and the moment,
 *   large, on the right.
 */
export function StepFrame({
  art,
  artSlot,
  eyebrow,
  title,
  titleId,
  lead,
  layout = "form",
  children,
}: {
  art?: MomentArtSrc | null;
  /** Something other than a moment in the art's place. */
  artSlot?: React.ReactNode;
  eyebrow: string;
  title: React.ReactNode;
  titleId: string;
  lead?: React.ReactNode;
  layout?: "form" | "hero";
  children?: React.ReactNode;
}) {
  const hero = layout === "hero";
  const moment = (width: number, float = true) => (art ? <MomentArt art={art} width={width} float={float} shadow={false} /> : artSlot);
  return (
    <div
      // Two columns from 880px of step width (a container query on the step section, see OnboardingTrail). Class
      // names are spelled out in full so Tailwind finds them.
      className={`flex flex-col items-center px-6 pb-7 pt-2 text-center sm:px-10 sm:pb-9 lg:items-start lg:p-0 lg:text-left @[880px]/step:grid @[880px]/step:items-center @[880px]/step:gap-16 ${
        hero ? "@[880px]/step:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]" : "@[880px]/step:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]"
      }`}
    >
      <div className="-mt-16 mb-1 flex h-[150px] items-end justify-center sm:-mt-20 sm:h-[170px] lg:hidden">{moment(170)}</div>

      {/* The words: the left column when split; otherwise just part of the stack. */}
      <div className="contents @[880px]/step:block">
        <div className={`-ml-4 mb-2 hidden lg:block ${hero ? "@[880px]/step:hidden" : ""}`}>{moment(hero ? 230 : 260)}</div>
        <p className="m-0 text-[11.5px] font-bold uppercase tracking-[0.18em]" style={{ color: C.accentDeep }}>
          {eyebrow}
        </p>
        <h1
          id={titleId}
          className={`m-0 mt-1.5 text-[26px] font-extrabold leading-tight sm:text-[30px] lg:mt-2 lg:text-[40px] @[880px]/step:text-[48px]`}
          style={{ color: C.text, fontFamily: "var(--font-display)" }}
        >
          {title}
        </h1>
        {lead && (
          <p className={`m-0 mt-2 max-w-[380px] text-[14.5px] leading-relaxed lg:mt-3 lg:max-w-[460px] lg:text-[16px] @[880px]/step:text-[17px]`} style={{ color: C.textMid }}>
            {lead}
          </p>
        )}
        {hero && children}
      </div>

      {/* The fields (form) or the large moment (hero): the right column when split. */}
      <div className={`contents @[880px]/step:flex @[880px]/step:flex-col ${hero ? "@[880px]/step:items-center" : "@[880px]/step:items-start @[880px]/step:[&>*:first-child]:mt-0"}`}>
        {hero ? <div className="hidden @[880px]/step:block">{moment(340)}</div> : children}
      </div>
    </div>
  );
}

export const FIELD_INPUT =
  "w-full rounded-xl border border-[var(--surface-border)] bg-[var(--canvas)] px-4 py-3 text-[15px] text-[var(--ink)] outline-none transition placeholder:text-[var(--text-muted)] focus:border-[var(--primary)] focus:bg-white focus:ring-2 focus:ring-[var(--primary-ring)] aria-[invalid=true]:border-[var(--danger-ink)]";

export function Field({ id, label, optional = false, children }: { id: string; label: string; optional?: boolean; children: React.ReactNode }) {
  return (
    <div className="min-w-0 text-left">
      <label htmlFor={id} className="mb-1.5 flex items-baseline gap-1.5 text-[13px] font-bold text-[var(--ink)]">
        {label}
        {optional && <span className="text-[12px] font-medium text-[var(--text-muted)]">Optional</span>}
      </label>
      {children}
    </div>
  );
}
