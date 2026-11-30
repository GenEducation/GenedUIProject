"use client";

import { useState } from "react";
import { ArrowRight, Check } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { STUDENT_AVATAR_IDS } from "@/constants/studentAvatars";
import { StudentAvatar } from "@/features/student/components/StudentAvatar";
import { useStudentStore } from "@/features/student/store/useStudentStore";
import { STUDENT_COLORS as C } from "@/features/student/theme/colors";
import { asError } from "@/utils/errors";
import { ONBOARDING_ART } from "../../art";
import { saveProfile } from "../../saveProfile";
import { Field, FIELD_INPUT, StepFrame } from "./StepFrame";

const greeting = () => {
  const h = new Date().getHours();
  if (h >= 5 && h < 12) return "Morning";
  if (h >= 12 && h < 17) return "Afternoon";
  if (h >= 17 && h < 21) return "Evening";
  return "Hey";
};

/**
 * "What should we call you?": the name (required), age (optional), and a face for the dashboard. A live line shows the
 * greeting the dashboard will use, so the name lands somewhere straight away. Saving the name is what moves the trail
 * on; there's no way past it without one.
 */
export function NameStep({ titleId }: { titleId: string }) {
  const avatarId = useStudentStore((s) => s.avatarId);
  const setAvatarId = useStudentStore((s) => s.setAvatarId);
  const [name, setName] = useState("");
  const [age, setAge] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const first = name.trim().split(/\s+/)[0];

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
    <form noValidate onSubmit={(e) => { e.preventDefault(); void submit(); }}>
      <StepFrame
        art={ONBOARDING_ART.name}
        eyebrow="Stop 1 · You"
        titleId={titleId}
        title="What should we call you?"
      >
        {/* The dashboard's greeting, filling in as they type. */}
        <div
          aria-hidden
          className="mt-4 flex items-center gap-2.5 rounded-full py-1.5 pl-1.5 pr-4"
          style={{ background: C.canvas, border: `1px solid ${C.border}` }}
        >
          <span className="overflow-hidden rounded-full" style={{ width: 30, height: 30 }}>
            <StudentAvatar id={avatarId} size={30} />
          </span>
          <span className="text-[15px] font-extrabold" style={{ color: C.text, fontFamily: "var(--font-display)" }}>
            {greeting()}, <span className="citron-mark">{first || "you"}</span>!
          </span>
        </div>

        <div className="mt-6 grid w-full max-w-[460px] grid-cols-[minmax(0,1fr)_92px] gap-3">
          <Field id="ob-name" label="Your name">
            <input
              id="ob-name"
              value={name}
              onChange={(e) => { setName(e.target.value.slice(0, 40)); if (error) setError(""); }}
              type="text"
              autoComplete="given-name"
              autoFocus
              required
              maxLength={40}
              aria-invalid={!!error && !name.trim()}
              placeholder="Your first name"
              className={FIELD_INPUT}
            />
          </Field>
          <Field id="ob-age" label="Age" optional>
            <input
              id="ob-age"
              value={age}
              onChange={(e) => setAge(e.target.value.replace(/\D/g, "").replace(/^0+/, "").slice(0, 2))}
              type="text"
              inputMode="numeric"
              placeholder="14"
              className={FIELD_INPUT}
            />
          </Field>
        </div>

        <fieldset className="m-0 mt-5 w-full max-w-[460px] border-0 p-0 text-left">
          <legend className="mb-2 text-[13px] font-bold text-[var(--ink)]">Pick your face</legend>
          <div role="radiogroup" aria-label="Avatar" className="flex flex-wrap gap-2">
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
                  className="relative rounded-full p-0 transition-transform hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary-ring)]"
                  style={{ boxShadow: on ? `0 0 0 3px ${C.accent}` : `0 0 0 1px ${C.border}`, background: "#fff" }}
                >
                  <span className="block overflow-hidden rounded-full" style={{ width: 36, height: 36 }}>
                    <StudentAvatar id={id} size={36} />
                  </span>
                  {on && (
                    <span className="absolute -bottom-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full ring-2 ring-white" style={{ background: C.ink, color: "#fff" }}>
                      <Check size={10} strokeWidth={3.2} />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </fieldset>

        {error && <p role="alert" className="m-0 mt-4 text-[13px] font-semibold text-[var(--danger-ink)]">{error}</p>}

        <Button type="submit" variant="primary" size="lg" loading={saving} disabled={saving} className="mt-7 min-w-[220px] !rounded-full" trailingIcon={<ArrowRight size={18} strokeWidth={2.4} />}>
          Continue
        </Button>
      </StepFrame>
    </form>
  );
}
