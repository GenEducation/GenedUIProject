"use client";

import { TUTOR_NAME } from "@/constants/tutor";
import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { LucideIcon } from "lucide-react";
import { ZooviLogo } from "@/components/shared/ZooviLogo";
import { MomentArt } from "@/components/shared/MomentArt";
import { UpgradeButton } from "@/features/billing/UpgradeButton";
import { useStudentStore } from "../../store/useStudentStore";
import { getStudentDisplayName } from "../../utils/displayName";
import { PRO_LOCK_ART } from "../../theme/momentArt";
import { activeNavKey, studentNavItems, type StudentNavItem } from "./navItems";


/**
 * The student portal's navigation, by screen (chosen by CSS, so nothing jumps on load):
 *
 * - Laptops and desktops (1024px up): a sidebar on the left, the Zoovi wordmark, each place as an icon and its full
 *   name, and the Go Pro card at its foot (not for Pro).
 * - Phones and tablets: one floating dock, bottom centre: Home · Report · Me and the padlock "Unlock Pro", in thumb
 *   reach. Icon over label on a phone, beside it from 640px; the current place sits on a lime pill. Pages leave room
 *   under their content for it (`.student-scroll` in globals.css).
 *
 * Lessons, voice, chat and a test in progress are focus screens and don't mount it.
 */
export function StudentNav() {
  const pathname = usePathname();
  const items = studentNavItems();
  const active = activeNavKey(pathname);
  return (
    <>
      <StudentSidebar items={items} active={active} />
      <StudentDock items={items} active={active} />
    </>
  );
}

type NavProps = { items: StudentNavItem[]; active: StudentNavItem["key"] | null };

function StudentSidebar({ items, active }: NavProps) {
  const studentProfile = useStudentStore((s) => s.studentProfile);
  const [upgradeError, setUpgradeError] = useState<string | null>(null);
  const showPro = !!studentProfile?.user_id && studentProfile.plan !== "PRO";

  return (
    <nav
      aria-label="Main"
      data-student-sidebar
      className="hidden h-full w-[248px] flex-none flex-col border-r border-[var(--surface-border)] bg-[var(--paper)] px-4 pb-4 pt-6 lg:flex"
    >
      <Link href="/student" aria-label="Zoovi home" className="mb-7 ml-2 self-start rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--primary-ring)]">
        <ZooviLogo height={36} />
      </Link>
      <ul className="m-0 flex list-none flex-col gap-1 p-0">
        {items.map((item) => {
          const on = item.key === active;
          return (
            <li key={item.key}>
              <Link
                href={item.path}
                aria-current={on ? "page" : undefined}
                className={`flex h-12 items-center gap-3 rounded-2xl px-4 text-[15px] no-underline transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary-ring)] ${
                  on ? "bg-[var(--soft-surface)] font-extrabold text-[var(--ink)]" : "font-semibold text-[var(--nav-text)] hover:bg-[var(--nav-hover)] hover:text-[var(--ink)]"
                }`}
              >
                <span
                  aria-hidden
                  className={`grid h-8 w-8 flex-none place-items-center rounded-full ${on ? "bg-[var(--accent)] text-[var(--ink)]" : ""}`}
                >
                  <NavIcon icon={item.icon} on={on} />
                </span>
                {item.longLabel}
              </Link>
            </li>
          );
        })}
      </ul>

      {showPro && (
        // Go Pro: the padlock, locked, lifting and tipping while you hover the card (it unlocks on payment:
        // ProCelebration).
        <section
          aria-labelledby="go-pro-title"
          className="group/gopro relative mt-auto overflow-hidden rounded-[22px] border border-[var(--surface-border)] bg-white px-4 pb-4 pt-4"
        >
          <div className="pointer-events-none absolute right-3 top-2.5 transition-transform duration-500 ease-out group-hover/gopro:-translate-y-1 group-hover/gopro:-rotate-6 motion-reduce:transition-none motion-reduce:group-hover/gopro:transform-none">
            <MomentArt art={PRO_LOCK_ART} width={50} shadow={false} />
          </div>
          <h2 id="go-pro-title" className="relative m-0 flex items-center gap-1.5 text-[19px] leading-tight text-[var(--ink)]" style={{ fontFamily: "var(--font-display)" }}>
            Go
            <span className="rounded-full bg-[var(--accent)] px-2 py-px text-[15px]">Pro</span>
          </h2>
          <p className="relative m-0 mt-1.5 max-w-[150px] text-[13px] leading-snug text-[var(--text-mid)]">
            Keep learning with {TUTOR_NAME}, no daily limits.
          </p>
          <UpgradeButton
            appearance="pill"
            userId={studentProfile!.user_id}
            userName={getStudentDisplayName(studentProfile)}
            userEmail={studentProfile!.email}
            billingCycle="monthly"
            onError={(m) => setUpgradeError(m || "Payment couldn't start. Try again in a moment.")}
            className="relative mt-3.5 w-full"
          />
          {upgradeError && (
            <p role="alert" className="relative m-0 mt-2 text-[12px] leading-snug text-danger-ink">
              {upgradeError}
            </p>
          )}
        </section>
      )}
    </nav>
  );
}

function StudentDock({ items, active }: NavProps) {
  const studentProfile = useStudentStore((s) => s.studentProfile);
  const [upgradeError, setUpgradeError] = useState<string | null>(null);
  const showPro = !!studentProfile?.user_id && studentProfile.plan !== "PRO";

  return (
    <nav
      aria-label="Main"
      data-student-dock
      className="fixed bottom-[calc(12px+env(safe-area-inset-bottom))] left-1/2 z-40 -translate-x-1/2 sm:bottom-[calc(20px+env(safe-area-inset-bottom))] lg:hidden"
    >
      {upgradeError && (
        // Above the dock, where there's room to read it; a tap dismisses it.
        <p
          role="alert"
          onClick={() => setUpgradeError(null)}
          className="absolute bottom-full left-1/2 mb-2 w-64 -translate-x-1/2 cursor-pointer rounded-xl border border-[var(--surface-border)] bg-white px-3 py-2 text-center text-[12px] leading-snug text-danger-ink shadow-[0_10px_30px_-12px_rgb(18_45_48/0.35)]"
        >
          {upgradeError}
        </p>
      )}
      <div className="flex items-center gap-1 rounded-full border border-[var(--surface-border)] bg-white p-1.5 shadow-[0_14px_34px_-14px_rgb(18_45_48/0.4),0_2px_6px_rgb(18_45_48/0.06)]">
        <Link
          href="/student"
          aria-label="Zoovi home"
          className="hidden h-11 w-11 flex-none place-items-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary-ring)] sm:grid"
        >
          <ZooviLogo variant="mark" height={26} />
        </Link>
        <span aria-hidden className="mx-0.5 hidden h-6 w-px bg-[var(--surface-border)] sm:block" />

        <ul className="m-0 flex list-none items-center gap-1 p-0">
          {items.map((item) => {
            const on = item.key === active;
            return (
              <li key={item.key}>
                <Link
                  href={item.path}
                  aria-current={on ? "page" : undefined}
                  className={`group/nav flex h-14 min-w-[64px] flex-col items-center justify-center gap-0.5 rounded-full px-2 text-[11.5px] leading-none no-underline transition-[background-color,color,transform] duration-200 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary-ring)] motion-reduce:active:scale-100 sm:h-11 sm:flex-row sm:gap-1.5 sm:px-4 sm:text-[14px] ${
                    on ? "bg-[var(--accent)] font-extrabold text-[var(--ink)]" : "font-bold text-[var(--nav-text)] hover:bg-[var(--nav-hover)] hover:text-[var(--ink)]"
                  }`}
                >
                  <NavIcon icon={item.icon} on={on} />
                  {item.label}
                </Link>
              </li>
            );
          })}
        </ul>

        {showPro && (
          <>
            <span aria-hidden className="mx-0.5 h-6 w-px bg-[var(--surface-border)]" />
            <UpgradeButton
              appearance="dock"
              icon={<MomentArt art={PRO_LOCK_ART} width={28} shadow={false} />}
              userId={studentProfile!.user_id}
              userName={getStudentDisplayName(studentProfile)}
              userEmail={studentProfile!.email}
              billingCycle="monthly"
              onError={(m) => setUpgradeError(m || "Payment couldn't start. Try again in a moment.")}
            >
              <span className="sm:hidden">Pro</span>
              <span className="hidden sm:inline">Unlock Pro</span>
            </UpgradeButton>
          </>
        )}
      </div>
    </nav>
  );
}

/** An item's icon: outlined; the current place filled with a soft tint and a touch bolder. */
function NavIcon({ icon: Icon, on }: { icon: LucideIcon; on: boolean }) {
  return <Icon aria-hidden size={20} strokeWidth={on ? 2.3 : 1.9} fill={on ? "currentColor" : "none"} fillOpacity={on ? 0.18 : undefined} />;
}
