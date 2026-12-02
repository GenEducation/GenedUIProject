"use client";

import { FEATURES } from "@/constants/features";
import React, { useEffect, useRef, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import { useStudentStore } from "../store/useStudentStore";
import { AUTO_OPEN_MIN, useIsMobile } from "../store/useSidebarStore";
import { getStudentDisplayName, titleCase } from "../utils/displayName";
import { STUDENT_COLORS } from "../theme/colors";
import { STRINGS } from "../constants/strings";
import {
  PanelLeftClose,
  PanelLeftOpen,
  Home as HomeIcon,
  Target,
  CalendarDays,
  FileText,
  User,
  type LucideIcon,
} from "lucide-react";
import { UpgradeButton } from "@/features/billing/UpgradeButton";
import { ZooviLogo, wordmarkLetterOffset } from "@/components/shared/ZooviLogo";
import { MomentArt } from "@/components/shared/MomentArt";
import { PRO_LOCK_ART } from "../theme/momentArt";

/* ═══ TOKENS ═══ — sourced from STUDENT_COLORS (see theme/colors.ts) */
const C = {
  sidebarBg: STUDENT_COLORS.sidebarLightBg,
  sidebarText: STUDENT_COLORS.sidebarLightText,
  sidebarActive: STUDENT_COLORS.sidebarLightActive,
  sidebarActiveBg: STUDENT_COLORS.sidebarLightActiveBg,
  sidebarBorder: STUDENT_COLORS.sidebarLightBorder,
  sidebarHover: STUDENT_COLORS.sidebarLightHover,
};

/**
 * A nav item's icon: one outline set; the page you're on is filled (a soft tint of its colour inside the outline,
 * which keeps details like the document's lines) and a touch bolder. It takes its colour from the item.
 */
function NavIcon({ icon: Icon, active }: { icon: LucideIcon; active: boolean }) {
  return (
    <Icon
      aria-hidden
      size={18}
      strokeWidth={active ? 2.2 : 1.9}
      fill={active ? "currentColor" : "none"}
      fillOpacity={active ? 0.2 : undefined}
    />
  );
}

/* ═══ NAV ITEM ═══ */
const NavItem = React.forwardRef<HTMLButtonElement, {
  icon: LucideIcon;
  label: string;
  active: boolean;
  onClick: () => void;
}>(function NavItem({ icon, label, active, onClick }, ref) {
  return (
    <button
      ref={ref}
      onClick={onClick}
      aria-current={active ? "page" : undefined}
      className="w-full flex items-center gap-3 rounded-2xl border-none cursor-pointer transition-all text-left"
      style={{
        padding: "12px 16px",
        background: active ? C.sidebarActiveBg : "transparent",
        color: active ? C.sidebarActive : C.sidebarText,
        fontSize: 15,
        fontWeight: active ? 700 : 600,
        fontFamily: "var(--font-body)",
      }}
      onMouseEnter={(e) => {
        if (!active) e.currentTarget.style.background = C.sidebarHover;
      }}
      onMouseLeave={(e) => {
        if (!active) e.currentTarget.style.background = "transparent";
      }}
    >
      <span className="w-[22px] flex items-center justify-center flex-shrink-0">
        <NavIcon icon={icon} active={active} />
      </span>
      <span>{label}</span>
      {active && (
        <div
          className="ml-auto w-1.5 h-1.5 rounded-full"
          style={{ background: C.sidebarActive }}
        />
      )}
    </button>
  );
});

interface StudentHomeSidebarProps {
  isOpen: boolean;
  onClose: () => void;
  onOpen: () => void;
}

const RAIL_W = 72;

export const StudentHomeSidebar = React.memo(function StudentHomeSidebar({
  isOpen,
  onClose,
  onOpen,
}: StudentHomeSidebarProps) {
  const router = useRouter();
  const pathname = usePathname();
  const { studentProfile } = useStudentStore();

  const plan   = studentProfile?.plan ?? "FREE";
  const isPro  = plan === "PRO";

  const getActiveNav = () => {
    if (pathname === "/student" || pathname === "/student/") return "home";
    if (pathname?.startsWith("/student/practice")) return "practice";
    if (pathname?.startsWith("/student/schedule")) return "schedule";
    if (pathname?.startsWith("/student/report-card")) return "report";
    if (pathname?.startsWith("/student/profile")) return "me";
    // Chat and Voice aren't nav items — no highlight, rather than the old
    // fallback of always highlighting "Home" while in a voice session.
    return null;
  };

  const activeNav = getActiveNav();

  const isMobile = useIsMobile();
  const [upgradeError, setUpgradeError] = useState<string | null>(null);
  const firstNavRef = useRef<HTMLButtonElement>(null);

  // The phone drawer: Escape closes it, and focus moves into it when it opens. (onClose through a ref: callers pass
  // a fresh arrow each render, which would otherwise re-run this and pull focus back on every render.)
  const onCloseRef = useRef(onClose);
  useEffect(() => { onCloseRef.current = onClose; }, [onClose]);
  useEffect(() => {
    if (!isMobile || !isOpen) return;
    firstNavRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCloseRef.current();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isMobile, isOpen]);

  const navigate = (path: string) => {
    router.push(path);
    if (window.innerWidth < AUTO_OPEN_MIN) onClose();
  };

  /** A payment that couldn't start: said in the upgrade card (opening the sidebar from the rail so it shows). */
  const showUpgradeError = (message: string) => {
    setUpgradeError(message || "Payment couldn't start. Try again in a moment.");
    if (!isOpen) onOpen();
  };

  const sidebarW = isOpen ? 264 : RAIL_W;
  const mobileWidth = 264;

  const navItems = [
    { icon: HomeIcon,     label: STRINGS.nav.home,       key: "home",     path: "/student" },
    ...(FEATURES.practice ? [{ icon: Target,       label: STRINGS.nav.practice,   key: "practice", path: "/student/practice" }] : []),
    ...(FEATURES.schedule ? [{ icon: CalendarDays, label: STRINGS.nav.schedule,   key: "schedule", path: "/student/schedule" }] : []),
    { icon: FileText,    label: STRINGS.nav.reportCard, key: "report",   path: "/student/report-card" },
    { icon: User,         label: STRINGS.nav.profile,    key: "me",       path: "/student/profile" },
  ];

  return (
    <>
      {isMobile && isOpen && (
        <div
          aria-hidden="true"
          className="fixed inset-0 z-30"
          style={{ background: "rgba(29,99,21,0.35)" }}
          onClick={onClose}
        />
      )}
      <aside
        className={`flex-shrink-0 flex flex-col overflow-hidden sidebar-transition ${
          isMobile ? "fixed inset-y-0 left-0 z-40 h-full" : "h-full"
        }`}
        style={
          isMobile
            ? {
                width: isOpen ? mobileWidth : 0,
                minWidth: isOpen ? mobileWidth : 0,
                maxWidth: "85vw",
                background: C.sidebarBg,
                borderRight: `1px solid ${C.sidebarBorder}`,
                boxShadow: isOpen ? "0 0 32px rgba(29,99,21,0.14)" : "none",
              }
            : {
                width: sidebarW,
                minWidth: sidebarW,
                background: C.sidebarBg,
                borderRight: `1px solid ${C.sidebarBorder}`,
              }
        }
      >
      {isOpen && (
        <div className="flex flex-col h-full" style={{ padding: "18px 14px" }}>
          {/* Header: logo + close */}
          <div className="flex items-center justify-between mb-7 px-0.5 py-1">
            <button aria-label="Zoovi home" onClick={() => navigate("/student")} style={{ background: "none", border: "none", cursor: "pointer", padding: 0, display: "flex", alignItems: "center" }}>
              <ZooviLogo height={46} priority />
            </button>
            {/* A quiet panel toggle: no box until hovered, lined up with the logo's letters, not its i-dot. */}
            <button aria-label="Close sidebar"
              onClick={onClose}
              className="sidebar-toggle flex items-center justify-center w-8 h-8 rounded-lg border-none cursor-pointer"
              style={{ transform: `translateY(${wordmarkLetterOffset(46)}px)` }}
              title="Close sidebar"
            >
              <PanelLeftClose size={18} strokeWidth={1.75} />
            </button>
          </div>

          {/* Nav */}
          <nav className="flex flex-col gap-1">
            {navItems.map((item, i) => (
              <NavItem
                ref={i === 0 ? firstNavRef : undefined}
                key={item.key}
                icon={item.icon}
                label={item.label}
                active={activeNav === item.key}
                onClick={() => navigate(item.path)}
              />
            ))}
          </nav>

          {/* Upgrade: the sidebar's single call to action, built like the dashboard's own cards (white, hairline
              border, a paper-and-ink render beside a Fredoka title) and its main button (the Continue Learning pill,
              a lime badge holding the icon). Quiet next to the dashboard, but the only thing in the sidebar's empty
              space. Student name/avatar are already in every page header, so they don't repeat here. Hidden for PRO. */}
          {!isPro && studentProfile?.user_id && (
            <section
              aria-labelledby="go-pro-title"
              className="group/gopro mt-auto relative overflow-hidden rounded-[22px]"
              style={{ background: STUDENT_COLORS.card, border: `1px solid ${C.sidebarBorder}`, padding: "16px 14px 14px" }}
            >
              {/* A paper padlock, locked: Pro is what opens it (and when a payment goes through, it unlocks:
                  ProCelebration). Still at rest (a sidebar is on screen all session); it lifts and tips while you
                  hover the card. */}
              <div
                className="pointer-events-none absolute transition-transform duration-500 ease-out group-hover/gopro:-translate-y-1 group-hover/gopro:-rotate-6 motion-reduce:transition-none motion-reduce:group-hover/gopro:transform-none"
                style={{ top: 10, right: 12 }}
              >
                <MomentArt art={PRO_LOCK_ART} width={50} shadow={false} />
              </div>
              <h2
                id="go-pro-title"
                className="relative m-0 flex items-center gap-1.5 text-[19px] leading-tight"
                style={{ color: STUDENT_COLORS.ink, fontFamily: "var(--font-display)" }}
              >
                Go
                <span
                  className="rounded-full px-2 py-px text-[15px]"
                  style={{ background: STUDENT_COLORS.accent, color: STUDENT_COLORS.ink }}
                >
                  Pro
                </span>
              </h2>
              <p
                className="relative m-0 mt-1.5 max-w-[150px] text-[13px] leading-snug"
                style={{ color: STUDENT_COLORS.textMid }}
              >
                Keep learning with {titleCase(studentProfile.ai_name || "Zoovi")}, no daily limits.
              </p>
              <UpgradeButton
                appearance="pill"
                userId={studentProfile.user_id}
                userName={getStudentDisplayName(studentProfile)}
                userEmail={studentProfile.email}
                billingCycle="monthly"
                onError={showUpgradeError}
                className="relative mt-3.5 w-full"
              />
              {upgradeError && (
                <p role="alert" className="relative m-0 mt-2 text-[12px] leading-snug text-danger-ink">
                  {upgradeError}
                </p>
              )}
            </section>
          )}
        </div>
      )}

      {!isOpen && !isMobile && (
        <div className="flex flex-col items-center h-full" style={{ padding: "18px 8px" }}>
          {/* Expand button */}
          <button aria-label="Open sidebar"
            onClick={onOpen}
            className="sidebar-toggle flex items-center justify-center w-8 h-8 rounded-lg border-none cursor-pointer mb-7"
            title="Open sidebar"
          >
            <PanelLeftOpen size={18} strokeWidth={1.75} />
          </button>

          {/* Nav icons */}
          <nav className="flex flex-col gap-1 items-center">
            {navItems.map((item) => {
              const active = activeNav === item.key;
              return (
                <button
                  key={item.key}
                  onClick={() => navigate(item.path)}
                  title={item.label}
                  aria-label={item.label}
                  aria-current={active ? "page" : undefined}
                  className="flex items-center justify-center rounded-xl border-none cursor-pointer transition-all"
                  style={{
                    width: 44,
                    height: 44,
                    background: active ? C.sidebarActiveBg : "transparent",
                    color: active ? C.sidebarActive : C.sidebarText,
                  }}
                  onMouseEnter={(e) => {
                    if (!active) e.currentTarget.style.background = C.sidebarHover;
                  }}
                  onMouseLeave={(e) => {
                    if (!active) e.currentTarget.style.background = "transparent";
                  }}
                >
                  <NavIcon icon={item.icon} active={active} />
                </button>
              );
            })}
          </nav>

          {/* Collapsed rail: the same upgrade action as the pill's lime badge on its own. */}
          {!isPro && studentProfile?.user_id && (
            <div className="mt-auto" title="Unlock Pro">
              <UpgradeButton
                userId={studentProfile.user_id}
                userName={getStudentDisplayName(studentProfile)}
                userEmail={studentProfile.email}
                billingCycle="monthly"
                onError={showUpgradeError}
                appearance="badge"
                className="h-11 w-11 justify-center"
              >
                <span className="sr-only">Unlock Pro</span>
              </UpgradeButton>
            </div>
          )}
        </div>
      )}
      </aside>
    </>
  );
});

StudentHomeSidebar.displayName = "StudentHomeSidebar";
