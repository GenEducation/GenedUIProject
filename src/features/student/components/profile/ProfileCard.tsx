"use client";

import { motion, useReducedMotion } from "framer-motion";
import { Check, CircleDashed, Clock3, Sparkles, Unlink } from "lucide-react";
import { MomentArt } from "@/components/shared/MomentArt";
import type { MomentArtSrc } from "../../theme/momentArt";

/**
 * Building blocks shared by the profile page's cards: the card shell (with its
 * staggered entrance), the render (or icon tile) beside each title, and the small
 * connection-status pill.
 */

export function ProfileCard({
  children,
  index = 0,
  className = "",
  featured = false,
  id,
}: {
  children: React.ReactNode;
  /** An anchor for the header's setup meter (PROFILE_ANCHOR). */
  id?: string;
  /** Position in the page's reveal order; drives the entrance stagger. */
  index?: number;
  className?: string;
  /**
   * The page's "Needs you" card: the one thing waiting on the student, promoted to the top with a lime edge and a
   * "Needs you" chip so it outranks every setting on the page.
   */
  featured?: boolean;
}) {
  const reduce = useReducedMotion();
  return (
    <motion.section
      id={id}
      initial={reduce ? false : { opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1], delay: reduce ? 0 : 0.06 + index * 0.05 }}
      // `group/card`: each card's render lifts on hover (CardArt).
      className={`group/card @container/card relative flex scroll-mt-24 flex-col rounded-[var(--radius-card)] border bg-white p-5 sm:p-7 ${
        featured
          ? "border-[var(--accent)] shadow-[0_0_0_3px_rgb(166_207_8/0.18),0_18px_40px_-26px_rgb(29_99_21/0.45)]"
          : "border-[var(--surface-border)] shadow-[0_1px_2px_rgb(18_45_48/0.04),0_14px_34px_-24px_rgb(18_45_48/0.28)]"
      } ${className}`}
    >
      {featured && (
        <p className="mb-4 inline-flex w-fit self-start items-center gap-1.5 rounded-full bg-[var(--accent)] px-3 py-1 text-[12px] font-extrabold uppercase tracking-[0.08em] text-[rgb(22_80_16)]">
          <Sparkles size={13} strokeWidth={2.4} aria-hidden />
          Needs you
        </p>
      )}
      {children}
    </motion.section>
  );
}

/**
 * A card's paper-and-ink render, in the place of its icon tile: still at rest (a still frame, and layered parts held
 * where they finish), it lifts and turns a little while you hover the card. `playing` plays an animated render's move
 * once each time it turns true (e.g. the loudspeaker while a voice sample plays). It overhangs its 52px slot a little,
 * so the card's text column (68px in) lines up as it does with an icon.
 */
export function CardArt({ art, size = 76, playing = false }: { art: MomentArtSrc; size?: number; playing?: boolean }) {
  const still: MomentArtSrc = playing ? art : { ...art, sprite: undefined };
  return (
    <div aria-hidden className="relative h-[52px] w-[52px] flex-none">
      <div
        className="absolute left-1/2 top-1/2 transition-transform duration-500 ease-out [&_.moment-layer]:[animation:none] group-hover/card:-translate-y-1 group-hover/card:-rotate-3 motion-reduce:transition-none motion-reduce:group-hover/card:transform-none"
        style={{ width: size, marginLeft: -size / 2, marginTop: -size / 2 }}
      >
        <MomentArt key={playing ? "playing" : "still"} art={still} width={size} shadow={false} />
      </div>
    </div>
  );
}

export function CardIcon({ children, size = 52 }: { children: React.ReactNode; size?: number }) {
  return (
    <div
      aria-hidden
      className="flex flex-none items-center justify-center rounded-full bg-[var(--soft-surface)]/70 text-[var(--primary)]"
      style={{ width: size, height: size }}
    >
      {children}
    </div>
  );
}

/**
 * Render (or icon tile) + title + description, the header every profile card opens with. `status` (a StatusPill, or a
 * few) sits beside the title: top right on a wide card, wrapping under the title on a narrow one, so every card says
 * where it stands in the same place.
 */
export function CardHeading({
  icon,
  art,
  artPlaying,
  title,
  description,
  status,
  children,
}: {
  icon?: React.ReactNode;
  /** A paper-and-ink render in place of the icon tile (CardArt). */
  art?: MomentArtSrc;
  artPlaying?: boolean;
  title: string;
  description?: React.ReactNode;
  status?: React.ReactNode;
  /** Extra content under the description, aligned with the text column. */
  children?: React.ReactNode;
}) {
  return (
    <div className="flex items-start gap-4">
      {art ? <CardArt art={art} playing={artPlaying} /> : <CardIcon>{icon}</CardIcon>}
      <div className="min-w-0 flex-1 pt-1">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
          <h2 className="text-[18px] font-extrabold leading-tight text-[var(--ink)]">{title}</h2>
          {status && <div className="flex flex-wrap items-center gap-1.5">{status}</div>}
        </div>
        {description && (
          <p className="mt-1.5 max-w-[52ch] text-[14px] leading-relaxed text-[var(--text-mid)]">{description}</p>
        )}
        {children}
      </div>
    </div>
  );
}

/** A card's content under its heading, lined up with the heading's text (68px in: the render's slot and the gap). */
export function CardBody({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`mt-5 sm:pl-[68px] ${className}`}>{children}</div>;
}

/**
 * A card's buttons, under the text column at the card's foot: in a row of cards of different heights the buttons
 * still line up along the bottom, and the space a shorter card has to spare sits above them, not under them.
 */
export function CardActions({ children }: { children: React.ReactNode }) {
  return <div className="mt-auto flex flex-wrap items-center gap-2 pt-5 sm:pl-[68px]">{children}</div>;
}

/** `todo`: not set up yet (nothing wrong, just not done); `off`: something went wrong or was declined. */
type PillTone = "todo" | "off" | "pending" | "on";

const PILL: Record<PillTone, { cls: string; Icon: typeof Check }> = {
  todo: { cls: "bg-[var(--canvas)] text-[var(--text-mid)] ring-1 ring-inset ring-[var(--surface-border)]", Icon: CircleDashed },
  off: { cls: "bg-[var(--danger-bg)] text-[var(--danger-ink)]", Icon: Unlink },
  pending: { cls: "bg-[var(--warning-bg)] text-[var(--warning-ink)]", Icon: Clock3 },
  on: { cls: "bg-[var(--accent)] text-[var(--accent-ink)]", Icon: Check },
};

export function StatusPill({ tone, children }: { tone: PillTone; children: React.ReactNode }) {
  const { cls, Icon } = PILL[tone];
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1 text-[12.5px] font-bold ${cls}`}>
      <Icon size={14} strokeWidth={2.4} aria-hidden />
      {children}
    </span>
  );
}
