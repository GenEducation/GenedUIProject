"use client";

import { useState } from "react";
import { ArrowRight, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { TutorMark } from "@/features/learning/components/TutorMark";
import { useStudentStore } from "@/features/student/store/useStudentStore";
import { useVoiceCatalogue, useVoicePreview, VoiceGrid } from "@/features/student/components/voice/VoicePicker";
import { titleCase } from "@/features/student/utils/displayName";
import { asError } from "@/utils/errors";
import { ONBOARDING_ART } from "../../art";
import { saveProfile } from "../../saveProfile";
import { useOnboardingStore } from "../../store/useOnboardingStore";
import { Field, FIELD_INPUT, StepFrame } from "./StepFrame";

/**
 * "Meet your tutor": a name for the AI tutor (Zoovi unless they choose one) and the voice it speaks in. Hearing a
 * voice never chooses it; tapping a card does, and Continue saves both. The same voice cards as Profile
 * (VoicePicker), where the voice can be changed later; the name can't. If the catalogue can't load, they go on with the default voice.
 */
export function TutorStep({ titleId }: { titleId: string }) {
  const profile = useStudentStore((s) => s.studentProfile);
  const confirmVoice = useOnboardingStore((s) => s.confirmVoice);
  const { voices, error: loadError, loaded } = useVoiceCatalogue();
  const preview = useVoicePreview();
  const [tutorName, setTutorName] = useState(profile?.ai_name ?? "");
  const [picked, setPicked] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const defaultId = voices.find((v) => v.is_default)?.id ?? voices[0]?.id ?? "";
  const saved = profile?.tutor_voice && voices.some((v) => v.id === profile.tutor_voice) ? profile.tutor_voice : null;
  const current = picked ?? saved ?? defaultId;
  const shownName = titleCase(tutorName.trim() || "Zoovi");

  const submit = async () => {
    if (!profile) return;
    preview.stop();
    setSaving(true);
    setError("");
    try {
      await saveProfile({
        ...(tutorName.trim() ? { ai_name: tutorName.trim() } : {}),
        ...(current ? { tutor_voice: current } : {}),
      });
      confirmVoice(profile.user_id);
    } catch (err) {
      setError(asError(err).message || "That didn't save. Try again.");
      setSaving(false);
    }
  };

  return (
    <form noValidate onSubmit={(e) => { e.preventDefault(); void submit(); }}>
      <StepFrame
        art={ONBOARDING_ART.tutor}
        artSlot={<TutorMark size={112} active />}
        eyebrow="Stop 2 · Your tutor"
        titleId={titleId}
        title={<>Meet <span className="citron-mark">{shownName}</span></>}
        lead="Your AI tutor teaches every chapter with you, out loud. Give it a name if you like, and pick the voice you'd enjoy hearing."
      >
        <div className="mt-6 w-full max-w-[560px]">
          <Field id="ob-tutor" label="Tutor's name" optional>
            <input
              id="ob-tutor"
              value={tutorName}
              onChange={(e) => setTutorName(e.target.value.slice(0, 24))}
              type="text"
              maxLength={24}
              placeholder="Zoovi"
              aria-describedby="ob-tutor-note"
              className={FIELD_INPUT}
            />
          </Field>
          {/* Profile can change the voice later, but not the name. */}
          <p id="ob-tutor-note" className="m-0 mt-1.5 text-left text-[12px] text-[var(--text-muted)]">
            This name stays, so pick one you like.
          </p>

          <div className="mt-5 text-left">
            <p className="m-0 mb-2 text-[13px] font-bold text-[var(--ink)]">
              {shownName}&apos;s voice <span className="font-medium text-[var(--text-muted)]">· tap ▶ to hear one</span>
            </p>
            {!loaded ? (
              <p className="m-0 flex items-center gap-2 text-[13px] text-[var(--text-mid)]">
                <Loader2 size={15} className="animate-spin" aria-hidden /> Loading voices…
              </p>
            ) : loadError || !voices.length ? (
              <p className="m-0 rounded-xl px-4 py-3 text-[13px] text-[var(--text-mid)]" style={{ background: "var(--canvas)" }}>
                Voices couldn&apos;t load right now. {shownName} will use the default voice; you can change it later in Profile.
              </p>
            ) : (
              <VoiceGrid voices={voices} current={current} preview={preview} onChoose={setPicked} columns="sm:grid-cols-2" listClassName="max-h-[248px] overflow-y-auto p-1 -m-1" />
            )}
          </div>
          <p className="m-0 mt-3 text-left text-[12px] text-[var(--text-muted)]">
            You can change the voice any time in Profile → Learning preferences.
          </p>
        </div>

        {error && <p role="alert" className="m-0 mt-4 text-[13px] font-semibold text-[var(--danger-ink)]">{error}</p>}

        <Button type="submit" variant="primary" size="lg" loading={saving} disabled={saving || !loaded} className="mt-7 min-w-[220px] !rounded-full" trailingIcon={<ArrowRight size={18} strokeWidth={2.4} />}>
          Continue
        </Button>
      </StepFrame>
    </form>
  );
}
