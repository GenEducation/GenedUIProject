"use client";

import { useEffect, useState } from "react";
import { Lightbulb, LogOut, Menu } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { useStudentStore, type StudentProfile as StudentProfileType } from "../store/useStudentStore";
import { useSidebarStore } from "../store/useSidebarStore";
import { useOnboardingStore } from "@/features/onboarding/store/useOnboardingStore";
import { getStudentDisplayName, titleCase } from "../utils/displayName";
import { useDebouncedResize } from "@/hooks/useDebouncedResize";
import { fetchProfile } from "@/features/auth/authService";
import { StudentHomeSidebar } from "./StudentHomeSidebar";
import { AvatarPickerModal } from "./AvatarPickerModal";
import { ProfileHero } from "./profile/ProfileHero";
import { SchoolCard } from "./profile/SchoolCard";
import { GuardianCard } from "./profile/GuardianCard";
import { DevicePairCard } from "./profile/DevicePairCard";
import { LearningPreferencesCard } from "./profile/LearningPreferencesCard";
import { useGuardianStatus } from "../hooks/useGuardianStatus";
import { pickNeedsYou, setupSteps } from "./profile/profilePriority";

export function StudentProfile() {
  const {
    studentProfile, setStudentProfile, logoutStudent,
    fetchEnrolledPartners,
    avatarId, setAvatarId,
    availablePartners, enrolledPartners, isEnrolledPartnersLoading,
  } = useStudentStore();
  // Read once here: the Guardian card shows it, and "Needs you" decides from it.
  const guardian = useGuardianStatus(studentProfile?.user_id);
  const school = {
    schoolLoading: isEnrolledPartnersLoading,
    schoolConnected: enrolledPartners.length > 0,
    schoolPending: availablePartners.some((p) => p.association_status === "PENDING"),
  };
  const needsYou = pickNeedsYou({ guardian: guardian.status, ...school });
  // The Bot card reads its own bots and reports how many, for the header's setup meter.
  const [botCount, setBotCount] = useState<number | null>(null);
  const setup = setupSteps({ guardian: guardian.status, ...school, bots: botCount });
  const { sidebarOpen, setSidebarOpen, applyResponsive } = useSidebarStore();
  const [avatarPickerOpen, setAvatarPickerOpen] = useState(false);
  const resetHints = useOnboardingStore((s) => s.resetHints);
  const [tipsReset, setTipsReset] = useState(false);

  useDebouncedResize(() => applyResponsive(window.innerWidth >= 1024));

  useEffect(() => {
    // One request fills both school lists: `/student/partners` returns every school with this student's status.
    fetchEnrolledPartners();
  }, [fetchEnrolledPartners]);

  /**
   * Heal a stale localStorage profile by pulling the latest from auth-service
   * once per user. Pre-feature logins persisted a profile with no
   * `preferred_voice`, which would show the default voice as current.
   */
  useEffect(() => {
    if (!studentProfile?.user_id) return;
    let cancelled = false;
    (async () => {
      try {
        const fresh = await fetchProfile(studentProfile.user_id);
        if (cancelled) return;
        const merged: StudentProfileType = {
          ...studentProfile,
          name: fresh.name ?? studentProfile.name,
          age: fresh.age ?? studentProfile.age,
          grade: fresh.grade ?? studentProfile.grade,
          school_board: fresh.school_board ?? studentProfile.school_board,
          ai_name: fresh.ai_name ?? studentProfile.ai_name,
          preferred_voice: fresh.preferred_voice ?? studentProfile.preferred_voice,
          // The server is the source of truth for the pick, including "none" (null): never keep a stale cached one.
          tutor_voice: "tutor_voice" in fresh ? fresh.tutor_voice : studentProfile.tutor_voice,
          plan: fresh.plan ?? studentProfile.plan,
          plan_expires_at: fresh.plan_expires_at ?? studentProfile.plan_expires_at,
        };
        setStudentProfile(merged);
        localStorage.setItem("gened_user_profile", JSON.stringify({ ...fresh }));
        if (fresh.access_token) localStorage.setItem("gened_auth_token", fresh.access_token);
      } catch (err) {
        console.warn("[StudentProfile] Failed to refresh profile:", err);
      }
    })();
    return () => { cancelled = true; };
    // Intentionally only on user_id change (i.e. once per logged-in user).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [studentProfile?.user_id]);

  const gradeLine = [
    studentProfile?.grade ? `Grade ${studentProfile.grade}` : null,
    studentProfile?.school_board,
  ].filter(Boolean).join(" · ") || "—";

  return (
    <div className="flex h-screen overflow-hidden bg-[var(--canvas)] font-[family-name:var(--font-body)] text-[var(--ink)]">
      <StudentHomeSidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} onOpen={() => setSidebarOpen(true)} />

      <main className="relative flex min-w-0 flex-1 flex-col overflow-hidden">
        {/* Mobile topbar */}
        {!sidebarOpen && (
          <div className="flex flex-none items-center gap-3 border-b border-[var(--surface-border)] bg-white px-4 py-3 md:hidden">
            {/* eslint-disable-next-line no-restricted-syntax -- icon-only topbar control matching the other student pages. */}
            <button
              aria-label="Open sidebar"
              onClick={() => setSidebarOpen(true)}
              className="flex h-[38px] w-[38px] flex-none items-center justify-center rounded-[10px] border border-[var(--surface-border)] bg-[var(--canvas)] text-[var(--text-mid)]"
            >
              <Menu size={16} strokeWidth={1.75} />
            </button>
            <span className="flex-1 text-center text-[15px] font-extrabold">My Profile</span>
            <div className="w-[38px] flex-none" />
          </div>
        )}

        <div className="relative flex-1 overflow-y-auto overflow-x-hidden">
          {/* Ambient shapes: soft-surface and citron washes at the page edges. */}
          <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
            <div className="absolute -right-24 -top-24 h-[340px] w-[340px] rounded-full bg-[var(--soft-surface)]/70 blur-2xl" />
            <div className="absolute -bottom-32 right-10 h-[300px] w-[300px] rounded-full bg-[rgb(217_242_121/0.28)] blur-3xl" />
          </div>

          <div className="@container/profile relative mx-auto w-full max-w-[1240px] px-4 pb-16 pt-6 sm:px-8 sm:pt-8 lg:px-10">
            {/* No page title on desktop: the sidebar says where you are, and the hero's name is the page's heading. */}
            <ProfileHero
              name={getStudentDisplayName(studentProfile)}
              gradeLine={gradeLine}
              tutorName={titleCase(studentProfile?.ai_name || "Zoovi")}
              avatarId={avatarId}
              onEditAvatar={() => setAvatarPickerOpen(true)}
              setup={setup}
            />

            {/* Needs you: the one card waiting on the student (pickNeedsYou), promoted above everything else. */}
            {needsYou === "guardian" && (
              <div className="mt-5">
                <GuardianCard index={1} guardian={guardian} featured />
              </div>
            )}
            {needsYou === "school" && (
              <div className="mt-5">
                <SchoolCard index={1} featured />
              </div>
            )}

            <div className="mt-5">
              <LearningPreferencesCard index={2} />
            </div>

            {/* Connections: whichever of guardian, school and bot isn't up top, side by side when there's room (the
                container's width, not the screen's: the sidebar takes part of the screen). */}
            <div
              className={`mt-5 grid grid-cols-1 gap-5 @[720px]/profile:grid-cols-2 ${
                needsYou ? "" : "@[1100px]/profile:grid-cols-3"
              }`}
            >
              {needsYou !== "guardian" && <GuardianCard index={3} guardian={guardian} />}
              {needsYou !== "school" && <SchoolCard index={4} />}
              <DevicePairCard index={5} onBotsChange={setBotCount} />
            </div>

            {/* Account: a quiet footer, not a card of its own. */}
            <footer className="mt-8 flex flex-col gap-3 border-t border-[var(--surface-border)] pt-5 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-[13px] text-[var(--text-muted)]" aria-live="polite">
                {tipsReset
                  ? "Page tips are back: each page shows its tip again the next time you open it."
                  : "Signed in to Zoovi as a student."}
              </p>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="tertiary"
                  size="sm"
                  onClick={() => { if (studentProfile?.user_id) resetHints(studentProfile.user_id); setTipsReset(true); }}
                  leadingIcon={<Lightbulb size={15} />}
                >
                  Show page tips again
                </Button>
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={logoutStudent}
                  leadingIcon={<LogOut size={15} />}
                >
                  Log out
                </Button>
              </div>
            </footer>
          </div>
        </div>
      </main>

      <AvatarPickerModal
        isOpen={avatarPickerOpen}
        onClose={() => setAvatarPickerOpen(false)}
        selectedId={avatarId}
        onSelect={setAvatarId}
      />
    </div>
  );
}
