"use client";

import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { STUDENT_AVATAR_IDS, type StudentAvatarId } from "@/constants/studentAvatars";
import { LABEL, TextField } from "@/features/forms/fields";
import { PLACEMENT_ENABLED } from "@/features/placement/placementEnabled";
import { StudentAvatar } from "@/features/student/components/StudentAvatar";
import { useStudentStore } from "@/features/student/store/useStudentStore";
import { asError } from "@/utils/errors";
import { ONBOARDING_ART } from "../../art";
import { saveProfile } from "../../saveProfile";
import { OnboardingBody } from "../OnboardingLayout";

const LEAD = PLACEMENT_ENABLED
  ? "Three quick steps and you're in: your name, your tutor's voice, then a short test so every lesson starts at your level."
  : "Two quick steps and you're in: your name, then your tutor's voice.";

/**
 * The top of the card: the face the student has picked beside the name they are typing, like the card they will have
 * on the dashboard. It reads the store directly, so it changes the moment a tile is tapped (before Continue): the new
 * face pops in over the old one.
 */
function ProfilePreview({ id, name, age }: { id: StudentAvatarId; name: string; age: string }) {
  const reduce = useReducedMotion();
  const shown = name.trim();
  return (
    <div aria-hidden className="flex items-center gap-4 rounded-[var(--radius-control)] bg-canvas p-3 sm:gap-5 sm:p-4">
      <div
        data-testid="ob-avatar-preview"
        data-avatar={id}
        className="relative h-[72px] w-[72px] shrink-0 rounded-full bg-white shadow-[0_10px_22px_-12px_rgba(20,30,10,0.5)] ring-[3px] ring-accent sm:h-20 sm:w-20"
      >
        <AnimatePresence initial={false}>
          <motion.span
            key={id}
            className="absolute inset-[3px] block overflow-hidden rounded-full"
            initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.6, rotate: -12 }}
            animate={{ opacity: 1, scale: 1, rotate: 0 }}
            exit={{ opacity: 0, transition: { duration: 0.12 } }}
            transition={reduce ? { duration: 0.15 } : { type: "spring", stiffness: 520, damping: 24 }}
          >
            <StudentAvatar id={id} size={80} alt="" />
          </motion.span>
        </AnimatePresence>
      </div>
      <div className="min-w-0">
        <p
          className={`m-0 truncate text-2xl leading-tight ${shown ? "text-ink" : "text-ink-mid/60"}`}
          style={{ fontFamily: "var(--font-display)" }}
        >
          {shown || "Your name"}
        </p>
        <p className="m-0 mt-0.5 text-sm text-ink-mid">{age ? `${age} years old` : "Pick a face that feels like you"}</p>
      </div>
    </div>
  );
}

/**
 * The first step, and the welcome: the name (required), age (optional) and a face for the dashboard, previewed live
 * at the top of the card. Saving the name is what moves onboarding on; there's no way past it without one.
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
        <ProfilePreview id={avatarId} name={name} age={age} />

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
          <div role="radiogroup" aria-label="Avatar" className="grid grid-cols-5 justify-items-center gap-y-2.5">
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
                  <span className="block h-11 w-11 overflow-hidden rounded-full">
                    <StudentAvatar id={id} size={44} />
                  </span>
                  {on && (
                    <span className="absolute -bottom-0.5 -right-0.5 flex h-[18px] w-[18px] items-center justify-center rounded-full bg-ink text-white ring-2 ring-white">
                      <Check size={11} strokeWidth={3.2} />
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
