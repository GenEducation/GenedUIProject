import { CalendarDays, FileText, Home, Target, User, type LucideIcon } from "lucide-react";
import { FEATURES } from "@/constants/features";

/** One top-level place in the student portal: the same list drives the sidebar (1024px up) and the dock (below). */
export interface StudentNavItem {
  key: "home" | "practice" | "schedule" | "report" | "me";
  /** Short, so it fits the dock: "Report", "Me". */
  label: string;
  /** In full, for the sidebar's room: "Report Card", "Profile". */
  longLabel: string;
  path: string;
  icon: LucideIcon;
}

export function studentNavItems(features: { practice: boolean; schedule: boolean } = FEATURES): StudentNavItem[] {
  return [
    { key: "home", label: "Home", longLabel: "Home", path: "/student", icon: Home },
    ...(features.practice ? [{ key: "practice" as const, label: "Practice", longLabel: "Practice", path: "/student/practice", icon: Target }] : []),
    ...(features.schedule ? [{ key: "schedule" as const, label: "Schedule", longLabel: "Schedule", path: "/student/schedule", icon: CalendarDays }] : []),
    { key: "report", label: "Report", longLabel: "Report Card", path: "/student/report-card", icon: FileText },
    { key: "me", label: "Me", longLabel: "Profile", path: "/student/profile", icon: User },
  ];
}

/**
 * Which place the student is in, from the path. A subject's chapters (/student/subjects/…) and a test belong to
 * Home, where they're opened from; lessons, chat and voice are focus screens with no navigation at all.
 */
export function activeNavKey(pathname: string | null | undefined): StudentNavItem["key"] | null {
  if (!pathname) return null;
  const p = pathname.replace(/\/+$/, "") || "/";
  if (p === "/student" || p.startsWith("/student/subjects") || p.startsWith("/student/test")) return "home";
  if (p.startsWith("/student/practice") || p.startsWith("/student/assessments")) return "practice";
  if (p.startsWith("/student/schedule")) return "schedule";
  if (p.startsWith("/student/report-card")) return "report";
  if (p.startsWith("/student/profile")) return "me";
  return null;
}
