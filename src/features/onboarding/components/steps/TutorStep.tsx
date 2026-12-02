"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { FieldError, LABEL, TextField } from "@/features/forms/fields";
import { useStudentStore } from "@/features/student/store/useStudentStore";
import { useVoiceCatalogue, useVoicePreview, VoiceGrid } from "@/features/student/components/voice/VoicePicker";
import { titleCase } from "@/features/student/utils/displayName";
import { asError } from "@/utils/errors";
import { ONBOARDING_ART } from "../../art";
import { saveProfile } from "../../saveProfile";
import { useOnboardingStore } from "../../store/useOnboardingStore";
import { OnboardingBody } from "../OnboardingLayout";

/**
 * "Meet your tutor": a name for the AI tutor (Zoovi unless they choose one) and the voice it speaks in. Hearing a
 * voice never chooses it; tapping a card does, and Continue saves both. The same voice cards as Profile
 * (VoicePicker), where the voice can be changed later; the name can't. If the catalogue can't load, they go on with
 * the default voice.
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
    <OnboardingBody
      titleId={titleId}
      width="md"
      long
      art={ONBOARDING_ART.tutor}
      title={
        <>
          Meet <mark className="zv-mark">{shownName}</mark>
        </>
      }
      lead="Your AI tutor teaches every chapter with you, out loud. Give it a name if you like, and pick a voice you'd enjoy."
    >
      <form noValidate onSubmit={(e) => { e.preventDefault(); void submit(); }} className="flex flex-col gap-5">
        <TextField
          id="ob-tutor"
          label="Tutor's name"
          value={tutorName}
          onChange={(e) => setTutorName(e.target.value.slice(0, 24))}
          maxLength={24}
          placeholder="Zoovi"
          hint="Optional. The name can't be changed later; the voice can, in Profile."
        />

        <div>
          <p className={LABEL}>Voice</p>
          {!loaded ? (
            <p className="m-0 flex items-center gap-2 text-sm text-ink-mid">
              <Loader2 size={15} className="animate-spin" aria-hidden /> Loading voices…
            </p>
          ) : loadError || !voices.length ? (
            <p className="m-0 rounded-[var(--radius-control)] bg-canvas px-4 py-3 text-sm text-ink-mid">
              Voices couldn&apos;t load right now. {shownName} will use the default voice; you can change it later in Profile.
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
