"use client";

import { useState } from "react";
import { useStudentStore, type StudentProfile } from "../../store/useStudentStore";
import { PttHotkeyConfig } from "../PttHotkeyConfig";
import { PROFILE_PREFS_ART } from "../../theme/momentArt";
import { CardHeading, ProfileCard } from "./ProfileCard";
import { TutorVoiceControl } from "./TutorVoiceControl";

/** Persist a profile patch to the store and the cached localStorage copy. */
function persistProfile(next: StudentProfile, accessToken?: string) {
  useStudentStore.getState().setStudentProfile(next);
  try {
    const stored = JSON.parse(localStorage.getItem("gened_user_profile") || "{}");
    localStorage.setItem("gened_user_profile", JSON.stringify({ ...stored, ...next }));
    if (accessToken) localStorage.setItem("gened_auth_token", accessToken);
  } catch {
    /* a corrupt cache is healed by the next profile fetch */
  }
}

/**
 * One setting: its name and what it does, with its control right under the words (not across the card), so what you
 * read and what you change stay together. The two settings stand side by side when the card has room.
 */
function Setting({
  title,
  description,
  control,
  hint,
}: {
  title: string;
  description: string;
  control: React.ReactNode;
  /** A first-visit page hint points here (onboarding/hints/pageHints.ts). */
  hint?: string;
}) {
  return (
    <div data-hint={hint} className="flex min-w-0 flex-col py-5 first:pt-0 last:pb-0 @[600px]/prefs:py-0 @[600px]/prefs:first:pr-7 @[600px]/prefs:last:pl-7">
      <h3 className="text-[15px] font-extrabold text-[var(--ink)]">{title}</h3>
      <p className="mt-1 text-[13px] leading-snug text-[var(--text-mid)]">{description}</p>
      <div className="mt-auto flex max-w-[340px] flex-col gap-1.5 pt-3.5">{control}</div>
    </div>
  );
}

/* ─── Voice activation ────────────────────────────────────────────────────── */
function ListenModeToggle() {
  const { voicePrefs, setListenMode } = useStudentStore();
  const modes = [
    { key: "continuous", label: "Continuous" },
    { key: "ptt", label: "Hold to talk" },
  ] as const;
  return (
    <div role="radiogroup" aria-label="Voice activation" className="grid grid-cols-2 rounded-full bg-[var(--canvas)] p-1 ring-1 ring-[var(--surface-border)]">
      {modes.map((m) => {
        const on = voicePrefs.listenMode === m.key;
        return (
          // eslint-disable-next-line no-restricted-syntax -- segment inside a radiogroup, not a standalone action.
          <button
            key={m.key}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => setListenMode(m.key)}
            className={`min-h-[36px] rounded-full px-3 py-1.5 text-[13.5px] font-bold transition ${
              on ? "bg-[image:var(--primary-fill)] text-white shadow-[0_3px_0_-1px_rgba(29,99,21,0.28)]" : "text-[var(--text-mid)] hover:text-[var(--ink)]"
            }`}
          >
            {m.label}
          </button>
        );
      })}
    </div>
  );
}

export function LearningPreferencesCard({ index }: { index: number }) {
  const listenMode = useStudentStore((s) => s.voicePrefs.listenMode);
  // While a voice sample plays, the headset plays its move: it drops onto its stand and the lime mic swings in.
  const [samplePlaying, setSamplePlaying] = useState(false);

  return (
    <ProfileCard index={index}>
      <CardHeading
        art={PROFILE_PREFS_ART}
        artPlaying={samplePlaying}
        title="Learning preferences"
        description="How your tutor sounds, and how you talk to it."
      />

      <div className="@container/prefs mt-6 sm:pl-[68px]">
        <div className="grid divide-y divide-[var(--surface-border)] @[600px]/prefs:grid-cols-2 @[600px]/prefs:divide-x @[600px]/prefs:divide-y-0">
        <Setting
          title="Tutor voice"
          hint="voice"
          description="Choose the voice for your AI tutor. It applies from your next voice lesson."
          control={<TutorVoiceControl persist={persistProfile} onSampleChange={setSamplePlaying} />}
        />

        {/* The push-to-talk key lives inside this row, on a line that's always there: switching modes changes
            the line, never the card's height, so the card beside it never stretches to a gap. */}
        <Setting
          title="Voice activation"
          description="Talk freely, or press and hold to speak."
          control={
            <>
              <ListenModeToggle />
              <span className="flex h-7 items-center" aria-live="polite">
                {listenMode === "ptt" ? (
                  <>
                    {/* A key to hold only means something with a keyboard: on a phone (or any small or touch-only
                        screen) push to talk is the lesson's talk button, so that's what this line says instead. */}
                    <span className="hidden sm:pointer-fine:inline-flex">
                      <PttHotkeyConfig inline />
                    </span>
                    <span className="text-[12px] text-[var(--text-muted)] sm:pointer-fine:hidden">
                      Hold the talk button in a lesson to speak.
                    </span>
                  </>
                ) : (
                  <span className="text-[12px] text-[var(--text-muted)]">Your tutor listens whenever you speak.</span>
                )}
              </span>
            </>
          }
        />
        </div>
      </div>
    </ProfileCard>
  );
}
