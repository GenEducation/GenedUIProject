"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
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
  Chip,
  ChipGroup,
  ConsentField,
  DoneCard,
  INPUT,
  MultiSelectField,
  SelectField,
  SendError,
  TextField,
  inputTone,
  isIndianMobile,
} from "./fields";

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

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * The first field that's flagged invalid, in page order: inputs/selects carry aria-invalid; chip groups and
 * multi-selects mark their fieldset with data-invalid, so we land on their first control (the summary for a
 * multi-select, since its checkboxes are hidden while it's closed).
 */
const FIRST_INVALID = '[aria-invalid="true"], fieldset[data-invalid] input, fieldset[data-invalid] summary';

/**
 * "Get an Invite" for teachers and schools: the parent form's sibling, with the questions an educator answers
 * (role, school, the classes and subjects they teach). Answers land in their own Google Form (educatorForm.ts).
 */
export function EducatorInviteForm() {
  const [step, setStep] = useState<1 | 2>(1);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<EducatorSignup["role"] | "">("");
  const [otherRole, setOtherRole] = useState("");
  const [school, setSchool] = useState("");
  const [city, setCity] = useState("");
  const [board, setBoard] = useState<EducatorSignup["board"] | "">("");
  const [otherBoard, setOtherBoard] = useState("");
  const [classes, setClasses] = useState<(typeof CLASSES)[number][]>([]);
  const [subjects, setSubjects] = useState<(typeof SUBJECTS)[number][]>([]);
  const [heardFrom, setHeardFrom] = useState<EducatorSignup["heardFrom"] | "">("");
  const [otherHeardFrom, setOtherHeardFrom] = useState("");
  const [consent, setConsent] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [status, setStatus] = useState<Status>("idle");

  const formRef = useRef<HTMLFormElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  // Where focus goes after the next render: the new step's heading, or the first field with an error.
  const pendingFocus = useRef<"heading" | "error" | null>(null);
  useEffect(() => {
    const target = pendingFocus.current;
    if (!target) return;
    pendingFocus.current = null;
    if (target === "heading") headingRef.current?.focus();
    else formRef.current?.querySelector<HTMLElement>(FIRST_INVALID)?.focus();
  });

  const goToStep = (next: 1 | 2) => {
    pendingFocus.current = "heading";
    setStep(next);
  };

  const clear = (field: Field) => setErrors((prev) => (prev[field] ? { ...prev, [field]: undefined } : prev));

  const validateSchool = (): Errors => {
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
    return e;
  };

  const validateTeaching = (): Errors => {
    const e: Errors = {};
    if (!classes.length) e.classes = "Pick at least one class.";
    if (!subjects.length) e.subjects = "Pick at least one subject.";
    if (!heardFrom) e.heardFrom = "Let us know how you found us.";
    else if (heardFrom === "Other" && !otherHeardFrom.trim()) e.heardFrom = "Where did you hear about us?";
    if (!consent) e.consent = "We need this to send your invite.";
    return e;
  };

  const continueToTeaching = () => {
    const nextErrors = validateSchool();
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) pendingFocus.current = "error";
    else goToStep(2);
  };

  const onSubmit = async (ev: FormEvent) => {
    ev.preventDefault();
    // Enter in a step-1 field submits the form: treat it as "Continue", not as the final send.
    if (step === 1) {
      continueToTeaching();
      return;
    }
    const e = { ...validateSchool(), ...validateTeaching() };
    setErrors(e);
    if (Object.keys(e).length || !role || !board || !heardFrom) {
      if (Object.keys(validateSchool()).length) setStep(1);
      pendingFocus.current = "error";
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
      <DoneCard message={<>We&apos;ll WhatsApp your educator invite to +91 {normalisePhone(phone)} soon.</>}>
        <Link
          href={ROUTES.educators}
          className="rounded-full bg-[#287624] px-6 py-3.5 text-sm font-bold text-white shadow-[0_8px_20px_-8px_rgba(40,118,36,0.7)] transition-colors hover:bg-[#22661F]"
        >
          Back to Zoovi for Educators
        </Link>
      </DoneCard>
    );
  }

  return (
    <form ref={formRef} onSubmit={onSubmit} noValidate className="space-y-3">
      <ol aria-label="Form progress" className="grid grid-cols-[1fr_28px_1fr] items-center gap-2">
        <li
          aria-current={step === 1 ? "step" : undefined}
          className={`rounded-full px-4 py-2.5 text-center text-sm font-bold ${step === 1 ? "bg-[#E3F0BF] text-[#1D6315]" : "bg-[#287624] text-white"}`}
        >
          <span aria-hidden="true">{step === 1 ? "1" : "✓"} · </span>
          Your school
          {step === 2 ? <span className="sr-only"> (done)</span> : null}
        </li>
        <li aria-hidden="true" className="h-px bg-[#287624]/30" />
        <li
          aria-current={step === 2 ? "step" : undefined}
          className={`rounded-full px-4 py-2.5 text-center text-sm font-bold ${step === 2 ? "bg-[#E3F0BF] text-[#1D6315]" : "bg-[#1D6315]/6 text-[#3B5533]/50"}`}
        >
          <span aria-hidden="true">2 · </span>
          Teaching context
        </li>
      </ol>

      {step === 1 ? (
        <div className="space-y-5" key="school-step">
          <div>
            <h2 ref={headingRef} tabIndex={-1} className="text-xl font-bold text-[#1D6315] outline-none">
              <span className="sr-only">Step 1 of 2: </span>
              Tell us about you and your school
            </h2>
            <p className="mt-1 text-sm font-medium text-[#3B5533]/60">We use this to connect you with the right Zoovi team.</p>
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <TextField
              id="educator-name"
              label="Your full name"
              value={name}
              onChange={(v) => (setName(v), clear("name"))}
              error={errors.name}
              autoComplete="name"
              placeholder="e.g. Anita Rao"
            />
            <TextField
              id="educator-phone"
              label="WhatsApp number"
              prefix="+91"
              value={phone}
              onChange={(v) => (setPhone(v), clear("whatsapp"))}
              error={errors.whatsapp}
              type="tel"
              inputMode="numeric"
              autoComplete="tel-national"
              placeholder="98765 43210"
            />
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <TextField
              id="educator-email"
              label="Email address"
              value={email}
              onChange={(v) => (setEmail(v), clear("email"))}
              error={errors.email}
              type="email"
              autoComplete="email"
              placeholder="you@school.edu.in"
            />
            <div>
              <SelectField
                id="educator-board"
                label="School board"
                value={board}
                onChange={(value) => (setBoard(value), clear("board"))}
                options={BOARDS}
                placeholder="Select school board"
                error={errors.board}
              />
              {board === "Other" && (
                <input
                  value={otherBoard}
                  onChange={(e) => (setOtherBoard(e.target.value), clear("board"))}
                  placeholder="Which board?"
                  aria-label="Other board"
                  className={`${INPUT} mt-2 ${inputTone(!!errors.board)}`}
                />
              )}
            </div>
          </div>

          <ChipGroup legend="Your role" error={errors.role}>
            {ROLES.map((r) => (
              <Chip key={r} type="radio" name="role" checked={role === r} onChange={() => (setRole(r), clear("role"))}>
                {r}
              </Chip>
            ))}
            {role === "Other" && (
              <input
                value={otherRole}
                onChange={(e) => (setOtherRole(e.target.value), clear("role"))}
                placeholder="Your role"
                aria-label="Other role"
                className={`${INPUT} mt-1 ${inputTone(!!errors.role)}`}
              />
            )}
          </ChipGroup>

          <div className="grid gap-5 sm:grid-cols-2">
            <TextField
              id="educator-school"
              label="School / institution"
              value={school}
              onChange={(v) => (setSchool(v), clear("school"))}
              error={errors.school}
              autoComplete="organization"
              placeholder="e.g. Delhi Public School"
            />
            <TextField
              id="educator-city"
              label="City"
              value={city}
              onChange={(v) => (setCity(v), clear("city"))}
              error={errors.city}
              autoComplete="address-level2"
              placeholder="e.g. Pune"
            />
          </div>

          <Button type="button" size="lg" fullWidth onClick={continueToTeaching}>
            Continue to teaching context
          </Button>
        </div>
      ) : (
        <div className="space-y-5" key="teaching-step">
          <div>
            <h2 ref={headingRef} tabIndex={-1} className="text-xl font-bold text-[#1D6315] outline-none">
              <span className="sr-only">Step 2 of 2: </span>
              Tell us about your teaching
            </h2>
            <p className="mt-1 text-sm font-medium text-[#3B5533]/60">Choose only the classes and subjects that apply to you.</p>
          </div>

          <div className="flex items-center justify-between gap-4 rounded-2xl bg-[#F1F6E6] px-5 py-3">
            <div className="min-w-0">
              <p className="truncate text-base font-bold text-[#1D6315]">{name.trim()} · {role}</p>
              <p className="truncate text-sm font-medium text-[#3B5533]/65">{school.trim()}, {city.trim()}</p>
            </div>
            <Button type="button" variant="tertiary" size="sm" onClick={() => goToStep(1)} className="shrink-0">
              Edit
            </Button>
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <MultiSelectField
              label="Classes you teach"
              name="classes"
              values={classes}
              options={CLASSES}
              placeholder="Choose classes"
              onChange={(values) => (setClasses(values), clear("classes"))}
              error={errors.classes}
            />

            <MultiSelectField
              label="Subjects you teach"
              name="subjects"
              values={subjects}
              options={SUBJECTS}
              placeholder="Choose subjects"
              onChange={(values) => (setSubjects(values), clear("subjects"))}
              error={errors.subjects}
            />
          </div>

          <SelectField
            id="educator-heard-from"
            label="How did you hear about us?"
            value={heardFrom}
            onChange={(value) => (setHeardFrom(value), clear("heardFrom"))}
            options={EDUCATOR_HEARD_FROM}
            placeholder="Select an option"
            error={errors.heardFrom}
          />
          {heardFrom === "Other" && (
            <input
              value={otherHeardFrom}
              onChange={(e) => (setOtherHeardFrom(e.target.value), clear("heardFrom"))}
              placeholder="Tell us where"
              aria-label="Where did you hear about us"
              className={`${INPUT} ${inputTone(!!errors.heardFrom)}`}
            />
          )}

          <ConsentField checked={consent} onChange={(v) => (setConsent(v), clear("consent"))} error={errors.consent} />
          {status === "error" ? <SendError /> : null}

          <div className="grid gap-4 sm:grid-cols-[160px_1fr]">
            <Button type="button" variant="outline" size="lg" fullWidth onClick={() => goToStep(1)}>
              Back
            </Button>
            <Button type="submit" size="lg" fullWidth loading={status === "sending"}>
              Request my educator invite
            </Button>
          </div>
        </div>
      )}

      <div className="flex flex-wrap justify-center gap-x-5 gap-y-1 border-t border-[#1D6315]/8 pt-3 text-center text-sm font-medium text-[#3B5533]/60">
        <p>
          Signing up as a parent?{" "}
          <Link href="/get-an-invite" className="font-bold text-[#287624] hover:underline">Get a parent invite</Link>
        </p>
        <p>
          Have a question?{" "}
          <Link href="/faq#schools" className="font-bold text-[#287624] hover:underline">Read the FAQs</Link>
        </p>
      </div>
    </form>
  );
}
