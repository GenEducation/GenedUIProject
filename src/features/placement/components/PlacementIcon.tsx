"use client";

import {
  BookOpen,
  Calculator,
  ClipboardCheck,
  Clock,
  Coins,
  FlaskConical,
  Globe2,
  Languages,
  Layers,
  Leaf,
  Library,
  ListChecks,
  Scale,
  ScrollText,
  type LucideIcon,
} from "lucide-react";

/**
 * A placement icon in the dashboard's own style: one lucide outline glyph in brand green on a soft rounded square.
 * Replaces the vendored PNG pack (public/placement/icons/), whose teal and blue tiles belonged to another palette.
 */
export function PlacementIcon({ icon: Icon, size = 36, className = "" }: { icon: LucideIcon; size?: number; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`inline-flex shrink-0 items-center justify-center rounded-[30%] ${className}`}
      style={{ width: size, height: size, background: "var(--pl-primary-soft)", color: "var(--pl-primary)" }}
    >
      <Icon size={Math.round(size * 0.5)} strokeWidth={2.2} />
    </span>
  );
}

/** The intro's and the complete screen's glyphs, by meaning. */
export const PLACEMENT_GLYPHS = {
  subjects: Library,
  questions: ListChecks,
  time: Clock,
  status: ClipboardCheck,
} satisfies Record<string, LucideIcon>;

/**
 * A subject's glyph. Matched by substring so bank spellings that vary ("Social & Political Science" vs "Social
 * Science", "EVS" vs "Environmental Studies") still resolve; anything unanticipated gets a neutral stack of layers.
 * Order matters: "Social & Political Science" must hit "social" before "science".
 */
const SUBJECT_GLYPHS: { match: RegExp; icon: LucideIcon }[] = [
  { match: /math/i, icon: Calculator },
  { match: /social|political|civics/i, icon: Scale },
  { match: /environmental|evs/i, icon: Leaf },
  { match: /science/i, icon: FlaskConical },
  { match: /english/i, icon: BookOpen },
  { match: /hindi/i, icon: Languages },
  { match: /geography/i, icon: Globe2 },
  { match: /history/i, icon: ScrollText },
  { match: /econom/i, icon: Coins },
];

export function subjectGlyph(subject: string): LucideIcon {
  return SUBJECT_GLYPHS.find((s) => s.match.test(subject))?.icon ?? Layers;
}
