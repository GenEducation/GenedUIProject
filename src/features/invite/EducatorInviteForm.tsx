"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { normalisePhone } from "@/features/webapp-campaign/googleForm";
import { ROUTES } from "@/features/marketing/routes";
import {
  BOARDS,
  CLASSES,
  EDUCATOR_HEARD_FROM,
  ROLES,
  SUBJECTS,
  submitEducatorInvite,
  type EducatorSignup,
} from "./educatorForm";
import {
  CheckboxField,
  Chip,
  ChipGroup,
  FormAlert,
  FormSection,
  FormSuccess,
  PRIMARY_LINK,
  SelectField,
  TEXT_LINK,
  TextField,
} from "@/features/forms/fields";
import { useFirstErrorFocus } from "@/features/forms/useFirstErrorFocus";
import { SCHOOL_SENT_ART } from "@/features/student/theme/momentArt";
import { isIndianMobile } from "./phone";

type Status = "idle" | "sending" | "done" | "error";
type Field =
  | "name"
  | "whatsapp"
  | "email"
  | "role"
  | "school"
  | "city"
  | "board"
  | "classes"
  | "subjects"
  | "heardFrom"
  | "consent";
type Errors = Partial<Record<Field, string>>;
type ClassName = (typeof CLASSES)[number];
type Subject = (typeof SUBJECTS)[number];

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Toggle `value` in `list`, keeping the options' own order (the Google Form expects it). */
function toggleIn<T extends string>(options: readonly T[], list: readonly T[], value: T): T[] {
  const next = list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
  return options.filter((o) => next.includes(o));
}

/**
 * "Get an Invite" for teachers and schools: the parent form's sibling, with the questions an educator answers
 * (role, school, the classes and subjects they teach). One page in three sections, so there is no step to lose
 * your place in. Answers land in their own Google Form (educatorForm.ts).
 */
export function EducatorInviteForm() {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<EducatorSignup["role"] | "">("");
  const [otherRole, setOtherRole] = useState("");
  const [school, setSchool] = useState("");
  const [city, setCity] = useState("");
  const [board, setBoard] = useState<EducatorSignup["board"] | "">("");
  const [otherBoard, setOtherBoard] = useState("");
  const [classes, setClasses] = useState<ClassName[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [heardFrom, setHeardFrom] = useState<EducatorSignup["heardFrom"] | "">("");
  const [otherHeardFrom, setOtherHeardFrom] = useState("");
  const [consent, setConsent] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [status, setStatus] = useState<Status>("idle");
  const { formRef, focusFirstError } = useFirstErrorFocus();

  const clear = (field: Field) => setErrors((prev) => (prev[field] ? { ...prev, [field]: undefined } : prev));

  const validate = (): Errors => {
    const e: Errors = {};
    if (name.trim().length < 2) e.name = "Please enter your full name.";
    if (!isIndianMobile(normalisePhone(phone))) e.whatsapp = "Enter a 10-digit WhatsApp number.";
    if (!EMAIL.test(email.trim())) e.email = "Enter a valid email address.";
    if (!role) e.role = "Choose your role.";
    else if (role === "Other" && !otherRole.trim()) e.role = "What's your role?";
    if (school.trim().length < 2) e.school = "Enter your school or institution.";
    if (city.trim().length < 2) e.city = "Enter your city.";
    if (!board) e.board = "Choose a school board.";
    else if (board === "Other" && !otherBoard.trim()) e.board = "Which board?";
    if (!classes.length) e.classes = "Pick at least one class.";
    if (!subjects.length) e.subjects = "Pick at least one subject.";
    if (!heardFrom) e.heardFrom = "Let us know how you found us.";
    else if (heardFrom === "Other" && !otherHeardFrom.trim()) e.heardFrom = "Where did you hear about us?";
    if (!consent) e.consent = "We need this to send your invite.";
    return e;
  };

  const onSubmit = async (ev: FormEvent) => {
    ev.preventDefault();
    const e = validate();
    setErrors(e);
    if (Object.keys(e).length || !role || !board || !heardFrom) {
      focusFirstError();
      return;
    }
    setStatus("sending");
    try {
      await submitEducatorInvite({
        name,
        whatsapp: normalisePhone(phone),
        email,
        school,
        city,
        role,
        otherRole,
        board,
        otherBoard,
        classes,
        subjects,
        heardFrom,
        otherHeardFrom,
      });
      setStatus("done");
    } catch {
      setStatus("error");
    }
  };

  if (status === "done") {
    return (
      <FormSuccess
        title="You're on the list!"
        art={SCHOOL_SENT_ART}
        message={<>We&apos;ll WhatsApp your educator invite to +91 {normalisePhone(phone)} soon.</>}
      >
        <Link href={ROUTES.educators} className={PRIMARY_LINK}>
          Back to Zoovi for Educators
        </Link>
      </FormSuccess>
    );
  }

  return (
    <form ref={formRef} onSubmit={onSubmit} noValidate className="space-y-8">
      <FormSection title="About you">
        <div className="grid gap-5 sm:grid-cols-2">
          <TextField
            id="educator-name"
            label="Your full name"
            value={name}
            onChange={(e) => (setName(e.target.value), clear("name"))}
            error={errors.name}
            autoComplete="name"
          />
          <TextField
            id="educator-phone"
            label="WhatsApp number"
            prefix="+91"
            value={phone}
            onChange={(e) => (setPhone(e.target.value), clear("whatsapp"))}
            error={errors.whatsapp}
            type="tel"
            inputMode="numeric"
            autoComplete="tel-national"
            placeholder="98765 43210"
          />
        </div>
        <TextField
          id="educator-email"
          label="Email address"
          value={email}
          onChange={(e) => (setEmail(e.target.value), clear("email"))}
          error={errors.email}
          type="email"
          autoComplete="email"
          placeholder="you@school.edu.in"
        />
        <ChipGroup id="educator-role" legend="Your role" error={role === "Other" ? undefined : errors.role}>
          {ROLES.map((r) => (
            <Chip key={r} type="radio" name="role" checked={role === r} onChange={() => (setRole(r), clear("role"))}>
              {r}
            </Chip>
          ))}
        </ChipGroup>
        {role === "Other" ? (
          <TextField
            id="educator-other-role"
            label="Other role"
            value={otherRole}
            onChange={(e) => (setOtherRole(e.target.value), clear("role"))}
            error={errors.role}
          />
        ) : null}
      </FormSection>

      <FormSection title="Your school">
        <div className="grid gap-5 sm:grid-cols-2">
          <TextField
            id="educator-school"
            label="School / institution"
            value={school}
            onChange={(e) => (setSchool(e.target.value), clear("school"))}
            error={errors.school}
            autoComplete="organization"
          />
          <TextField
            id="educator-city"
            label="City"
            value={city}
            onChange={(e) => (setCity(e.target.value), clear("city"))}
            error={errors.city}
            autoComplete="address-level2"
          />
        </div>
        <SelectField
          id="educator-board"
          label="School board"
          value={board}
          onValueChange={(value) => (setBoard(value), clear("board"))}
          options={BOARDS}
          placeholder="Select a board"
          error={board === "Other" ? undefined : errors.board}
        />
        {board === "Other" ? (
          <TextField
            id="educator-other-board"
            label="Other board"
            value={otherBoard}
            onChange={(e) => (setOtherBoard(e.target.value), clear("board"))}
            error={errors.board}
          />
        ) : null}
      </FormSection>

      <FormSection title="What you teach">
        <ChipGroup id="educator-classes" legend="Classes you teach" hint="Pick all that apply." error={errors.classes}>
          {CLASSES.map((c) => (
            <Chip
              key={c}
              type="checkbox"
              name="classes"
              checked={classes.includes(c)}
              onChange={() => (setClasses((prev) => toggleIn(CLASSES, prev, c)), clear("classes"))}
            >
              {c}
            </Chip>
          ))}
        </ChipGroup>
        <ChipGroup id="educator-subjects" legend="Subjects you teach" hint="Pick all that apply." error={errors.subjects}>
          {SUBJECTS.map((s) => (
            <Chip
              key={s}
              type="checkbox"
              name="subjects"
              checked={subjects.includes(s)}
              onChange={() => (setSubjects((prev) => toggleIn(SUBJECTS, prev, s)), clear("subjects"))}
            >
              {s}
            </Chip>
          ))}
        </ChipGroup>
        <SelectField
          id="educator-heard-from"
          label="How did you hear about us?"
          value={heardFrom}
          onValueChange={(value) => (setHeardFrom(value), clear("heardFrom"))}
          options={EDUCATOR_HEARD_FROM}
          placeholder="Select an option"
          error={heardFrom === "Other" ? undefined : errors.heardFrom}
        />
        {heardFrom === "Other" ? (
          <TextField
            id="educator-other-heard-from"
            label="Where did you hear about us"
            value={otherHeardFrom}
            onChange={(e) => (setOtherHeardFrom(e.target.value), clear("heardFrom"))}
            error={errors.heardFrom}
          />
        ) : null}
      </FormSection>

      <div className="space-y-5 border-t border-border pt-6">
        <CheckboxField id="educator-consent" checked={consent} onCheckedChange={(v) => (setConsent(v), clear("consent"))} error={errors.consent}>
          Yes, GenEd can contact me on WhatsApp about my invite and ask for feedback.
        </CheckboxField>

        {status === "error" ? <FormAlert>Couldn&apos;t send. Please check your connection and try again.</FormAlert> : null}

        <Button type="submit" size="lg" fullWidth loading={status === "sending"}>
          Request my educator invite
        </Button>

        <p className="text-center text-sm text-ink-mid">
          Signing up as a parent?{" "}
          <Link href="/get-an-invite" className={TEXT_LINK}>
            Parent invite
          </Link>
          <span aria-hidden="true" className="mx-2">
            ·
          </span>
          <Link href="/faq#schools" className={TEXT_LINK}>
            Read the FAQs
          </Link>
        </p>
      </div>
    </form>
  );
}
