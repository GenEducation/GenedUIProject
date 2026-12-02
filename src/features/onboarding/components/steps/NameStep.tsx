"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { STUDENT_AVATAR_IDS } from "@/constants/studentAvatars";
import { LABEL, TextField } from "@/features/forms/fields";
import { PLACEMENT_ENABLED } from "@/features/placement/placementEnabled";
import { StudentAvatar } from "@/features/student/components/StudentAvatar";
import { useStudentStore } from "@/features/student/store/useStudentStore";
import { asError } from "@/utils/errors";
import { ONBOARDING_ART } from "../../art";
import { saveProfile } from "../../saveProfile";
import { OnboardingBody } from "../OnboardingLayout";

const LEAD = PLACEMENT_ENABLED
  ? "Three quick steps and you're in: your name, your tutor, then a short test so every lesson starts at your level."
  : "Two quick steps and you're in: your name, then your tutor.";

/**
 * The first step, and the welcome: the name (required), age (optional) and a face for the dashboard. Saving the name
 * is what moves onboarding on; there's no way past it without one.
 */
export function NameStep({ titleId }: { titleId: string }) {
  const avatarId = useStudentStore((s) => s.avatarId);
  const setAvatarId = useStudentStore((s) => s.setAvatarId);
  const [name, setName] = useState("");
  const [age, setAge] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const submit = async () => {
    if (!name.trim()) {
      setError("Enter your name to continue.");
      return;
    }
    const ageNum = Number(age);
    setSaving(true);
    setError("");
    try {
      await saveProfile({ name: name.trim(), ...(age && ageNum > 0 ? { age: ageNum } : {}) });
    } catch (err) {
      setError(asError(err).message || "Your name couldn't be saved. Try again.");
      setSaving(false);
    }
  };

  return (
    <OnboardingBody
      titleId={titleId}
      art={ONBOARDING_ART.name}
      title={
        <>
          Welcome to <mark className="zv-mark">Zoovi</mark>
        </>
      }
      lead={LEAD}
    >
      <form noValidate onSubmit={(e) => { e.preventDefault(); void submit(); }} className="flex flex-col gap-5">
        <div className="grid grid-cols-[minmax(0,1fr)_128px] gap-3">
          <TextField
            id="ob-name"
            label="Your name"
            value={name}
            onChange={(e) => { setName(e.target.value.slice(0, 40)); if (error) setError(""); }}
            autoComplete="given-name"
            autoFocus
            required
            maxLength={40}
            error={error || undefined}
          />
          <TextField
            id="ob-age"
            label="Age (optional)"
            value={age}
            onChange={(e) => setAge(e.target.value.replace(/\D/g, "").replace(/^0+/, "").slice(0, 2))}
            inputMode="numeric"
          />
        </div>

        <fieldset className="m-0 border-0 p-0">
          <legend className={LABEL}>Pick your face</legend>
          <div role="radiogroup" aria-label="Avatar" className="flex flex-wrap gap-1.5">
            {STUDENT_AVATAR_IDS.map((id) => {
              const on = id === avatarId;
              return (
                // eslint-disable-next-line no-restricted-syntax -- an avatar tile in a radiogroup, not a CTA.
                <button
                  key={id}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  aria-label={id.replace(/_/g, " ")}
                  onClick={() => setAvatarId(id)}
                  className={`relative rounded-full bg-white p-0 transition-transform hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink ${
                    on ? "ring-[3px] ring-accent" : "ring-1 ring-border"
                  }`}
                >
                  <span className="block h-8 w-8 overflow-hidden rounded-full">
                    <StudentAvatar id={id} size={32} />
                  </span>
                  {on && (
                    <span className="absolute -bottom-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-ink text-white ring-2 ring-white">
                      <Check size={10} strokeWidth={3.2} />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </fieldset>

        <Button type="submit" size="lg" fullWidth loading={saving} disabled={saving} className="mt-1">
          Continue
        </Button>
      </form>
    </OnboardingBody>
  );
}
