"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { TUTOR_NAME } from "@/constants/tutor";
import { FieldError, LABEL } from "@/features/forms/fields";
import { useStudentStore } from "@/features/student/store/useStudentStore";
import { useVoiceCatalogue, useVoicePreview, VoiceGrid } from "@/features/student/components/voice/VoicePicker";
import { asError } from "@/utils/errors";
import { ONBOARDING_ART } from "../../art";
import { saveProfile } from "../../saveProfile";
import { useOnboardingStore } from "../../store/useOnboardingStore";
import { OnboardingBody } from "../OnboardingLayout";

/**
 * "Meet Zoovi": the voice the AI tutor speaks in (the tutor is always Zoovi; it has no name to choose). Hearing a
 * voice never chooses it; tapping a card does, and Continue saves it. The same voice cards as Profile (VoicePicker),
 * where the voice can be changed later. If the catalogue can't load, they go on with the default voice.
 */
export function TutorStep({ titleId }: { titleId: string }) {
  const profile = useStudentStore((s) => s.studentProfile);
  const confirmVoice = useOnboardingStore((s) => s.confirmVoice);
  const { voices, error: loadError, loaded } = useVoiceCatalogue();
  const preview = useVoicePreview();
  const [picked, setPicked] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const defaultId = voices.find((v) => v.is_default)?.id ?? voices[0]?.id ?? "";
  const saved = profile?.tutor_voice && voices.some((v) => v.id === profile.tutor_voice) ? profile.tutor_voice : null;
  const current = picked ?? saved ?? defaultId;

  const submit = async () => {
    if (!profile) return;
    preview.stop();
    setSaving(true);
    setError("");
    try {
      if (current) await saveProfile({ tutor_voice: current });
      confirmVoice(profile.user_id);
    } catch (err) {
      setError(asError(err).message || "That didn't save. Try again.");
      setSaving(false);
    }
  };

  return (
    <OnboardingBody
      titleId={titleId}
      width="md"
      long
      art={ONBOARDING_ART.tutor}
      title={
        <>
          Meet <mark className="zv-mark">{TUTOR_NAME}</mark>
        </>
      }
      lead={`${TUTOR_NAME} is your AI tutor. It teaches every chapter with you, out loud. Pick a voice you'd enjoy.`}
    >
      <form noValidate onSubmit={(e) => { e.preventDefault(); void submit(); }} className="flex flex-col gap-5">
        <div>
          <p className={LABEL}>Voice</p>
          {!loaded ? (
            <p className="m-0 flex items-center gap-2 text-sm text-ink-mid">
              <Loader2 size={15} className="animate-spin" aria-hidden /> Loading voices…
            </p>
          ) : loadError || !voices.length ? (
            <p className="m-0 rounded-[var(--radius-control)] bg-canvas px-4 py-3 text-sm text-ink-mid">
              Voices couldn&apos;t load right now. {TUTOR_NAME} will use the default voice; you can change it later in Profile.
            </p>
          ) : (
            <div className="flex flex-col gap-3">
              <VoiceGrid voices={voices} current={current} preview={preview} onChoose={setPicked} columns="sm:grid-cols-2" />
            </div>
          )}
        </div>

        <div role="alert">
          <FieldError id="ob-tutor-error">{error || undefined}</FieldError>
        </div>

        <Button type="submit" size="lg" fullWidth loading={saving} disabled={saving || !loaded} className="mt-1">
          Continue
        </Button>
      </form>
    </OnboardingBody>
  );
}
