"use client";

import { useEffect, useState } from "react";
import { Loader2, MicOff } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { updateProfile } from "@/features/auth/authService";
import { genderOf, PlayButton, RecommendedPill, useVoiceCatalogue, useVoicePreview, VoiceGrid } from "../voice/VoicePicker";
import { useStudentStore, type StudentProfile } from "../../store/useStudentStore";

/**
 * The tutor voice: the current one with a preview in the profile row, and the whole catalogue in a dialog where any voice
 * can be heard before it is chosen. Hearing never saves; choosing saves `tutor_voice` (the backend's app voice id, ADR
 * 0036), which the next voice lesson speaks in. No pick, or one the catalogue dropped, shows the catalogue's default: what
 * the backend speaks for such a student too.
 */
export function TutorVoiceControl({
  persist,
  onSampleChange,
}: {
  persist: (next: StudentProfile, accessToken?: string) => void;
  /** Told when a voice sample starts and stops playing (the card's loudspeaker plays its rings meanwhile). */
  onSampleChange?: (playing: boolean) => void;
}) {
  const profile = useStudentStore((s) => s.studentProfile);
  const { voices, error: loadError, loaded } = useVoiceCatalogue();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const preview = useVoicePreview();
  const samplePlaying = preview.playing?.state === "playing";
  useEffect(() => {
    onSampleChange?.(samplePlaying);
  }, [samplePlaying, onSampleChange]);

  const saved = profile?.tutor_voice;
  const defaultId = voices.find((v) => v.is_default)?.id ?? "";
  const current = saved && voices.some((v) => v.id === saved) ? saved : defaultId;
  const currentVoice = voices.find((v) => v.id === current);

  const choose = async (id: string) => {
    if (!profile || saving || id === current) return;
    setSaving(id);
    setSaveError(null);
    try {
      const res = await updateProfile({ user_id: profile.user_id, tutor_voice: id });
      persist({ ...profile, tutor_voice: res.tutor_voice ?? id }, res.access_token);
    } catch (err: unknown) {
      setSaveError(err instanceof Error ? err.message : "Couldn't save voice. Please try again.");
    } finally {
      setSaving(null);
    }
  };

  const close = () => {
    preview.stop();
    setOpen(false);
  };

  return (
    <>
      {/* The current voice as one field, shaped like the other preferences' controls: hear it on the left, open the
          catalogue from the rest. */}
      <div className="flex min-h-[56px] items-center gap-2.5 rounded-full bg-white py-2 pl-2 pr-2 ring-1 ring-[var(--surface-border)] transition hover:ring-[var(--tutor-soft)]">
        {currentVoice ? (
          <PlayButton voice={currentVoice} preview={preview} />
        ) : (
          <span aria-hidden className="flex h-9 w-9 flex-none items-center justify-center rounded-full bg-[var(--canvas)] text-[var(--text-muted)]">
            {loaded ? <MicOff size={15} /> : <Loader2 size={15} className="animate-spin" />}
          </span>
        )}
        {/* eslint-disable-next-line no-restricted-syntax -- the field itself opens the voice catalogue, like a select. */}
        <button
          type="button"
          onClick={() => setOpen(true)}
          disabled={!voices.length}
          aria-label="Change voice"
          className="flex min-w-0 flex-1 items-center gap-2 rounded-full py-1 pl-0.5 pr-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary-ring)] disabled:cursor-not-allowed"
        >
          <span className="min-w-0 flex-1" aria-live="polite">
            <span className="block truncate text-[14px] font-bold text-[var(--ink)]">
              {currentVoice ? currentVoice.label : loaded ? (loadError ? "Voices unavailable" : "No voices available") : "Loading voices…"}
            </span>
            {currentVoice && (genderOf(currentVoice) || currentVoice.is_default) && (
              <span className="mt-0.5 flex items-center gap-1 text-[11.5px] capitalize text-[var(--text-mid)]">
                {genderOf(currentVoice)}
                {genderOf(currentVoice) && currentVoice.is_default && <span aria-hidden>·</span>}
                {currentVoice.is_default && <span className="font-semibold text-[var(--primary)]">Default</span>}
                {currentVoice.is_default && (
                  <span className="ml-1 normal-case">
                    <RecommendedPill />
                  </span>
                )}
              </span>
            )}
          </span>
          {voices.length > 0 && (
            <span className="flex flex-none items-center gap-0.5 text-[12.5px] font-bold text-[var(--primary)]">
              Change
            </span>
          )}
        </button>
      </div>
      {loadError && <p className="text-[12px] text-[var(--danger-ink)]">Couldn&apos;t load voices: {loadError}</p>}

      <Modal
        open={open}
        onClose={close}
        size="lg"
        title="Choose your tutor voice"
        titleVisible
        footer={
          <div className="flex items-center justify-between gap-3 border-t border-[var(--surface-border)] px-6 py-4">
            <p className={`text-[12px] ${saveError ? "text-[var(--danger-ink)]" : "text-[var(--text-muted)]"}`} aria-live="polite">
              {saveError ?? (saving ? "Saving…" : "Your tutor uses this voice from your next voice lesson.")}
            </p>
            <Button variant="primary" size="md" onClick={close}>
              Done
            </Button>
          </div>
        }
      >
        <div className="px-5 pb-4 pt-1 sm:px-6">
          <p className="text-[13px] text-[var(--text-mid)]">Tap ▶ to hear a voice, then tap the card to make it yours.</p>
          <div className="mt-3">
            <VoiceGrid voices={voices} current={current} saving={saving} preview={preview} onChoose={(id) => void choose(id)} />
          </div>
        </div>
      </Modal>
    </>
  );
}
