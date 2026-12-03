import type { MomentArtSrc } from "@/features/student/theme/momentArt";
import { EMPTY_REPORT_ART } from "@/features/student/theme/momentArt";

/**
 * The first-visit hints: one small card per page, shown the first time a student opens that page (after
 * onboarding), beside the thing it's about. Adding one is one entry here plus a `data-hint` on its target.
 * `{tutor}` is replaced with the student's tutor name.
 */
export interface PageHintDef {
  id: string;
  /** Does this hint belong to the page at `pathname`? */
  matches: (pathname: string) => boolean;
  /** CSS selector of the element the card points at. */
  target: string;
  title: string;
  body: string;
  art?: MomentArtSrc;
}

export const PAGE_HINTS: PageHintDef[] = [
  {
    id: "dashboard",
    matches: (p) => p === "/student" || p === "/student/",
    target: '[data-hint="subjects"] > *:first-child',
    title: "Pick a subject to begin",
    body: "Your first chapter is one tap away.",
  },
  {
    id: "chapters",
    matches: (p) => p.startsWith("/student/subjects/"),
    target: '[data-hint="chapters"] > *:first-child',
    title: "Start here",
    body: "{tutor} walks you through each chapter, step by step. Come back any time and it picks up where you left off.",
  },
  {
    id: "report-card",
    matches: (p) => p.startsWith("/student/report-card"),
    target: '[data-hint="report"]',
    title: "Your report card grows with you",
    body: "It fills in as you finish chapters. Check back after your first one.",
    art: EMPTY_REPORT_ART,
  },
  {
    id: "profile",
    matches: (p) => p.startsWith("/student/profile"),
    target: '[data-hint="voice"]',
    title: "Want a different voice?",
    body: "Change {tutor}'s voice here any time.",
  },
];

export const hintFor = (pathname: string) => PAGE_HINTS.find((h) => h.matches(pathname)) ?? null;
