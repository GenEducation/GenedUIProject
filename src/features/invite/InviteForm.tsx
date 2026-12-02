"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/Button";
import {
  BOARDS,
  GRADES,
  HEARD_FROM,
  SUBJECTS,
  normalisePhone,
  submitBetaSignup,
  type BetaSignup,
} from "@/features/webapp-campaign/googleForm";
import {
  CheckboxField,
  Chip,
  ChipGroup,
  FormAlert,
  FormSection,
  FormSuccess,
  PRIMARY_LINK,
  TEXT_LINK,
  TextField,
} from "@/features/forms/fields";
import { useFirstErrorFocus } from "@/features/forms/useFirstErrorFocus";
import { SCHOOL_SENT_ART } from "@/features/student/theme/momentArt";
import { isIndianMobile } from "./phone";

type Status = "idle" | "sending" | "done" | "error";
type Field = "name" | "whatsapp" | "grade" | "board" | "subjects" | "heardFrom" | "consent";
type Errors = Partial<Record<Field, string>>;
type Subject = (typeof SUBJECTS)[number];

/**
 * "Get an Invite" for parents: they leave their details and we WhatsApp them an invite. Answers land in the same
 * Google Form as the /pre-order pilot sign-up (googleForm.ts), but here the parent picks their subjects and says
 * where they heard of us, instead of the ad page's fixed answers.
 */
export function InviteForm() {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [grade, setGrade] = useState<BetaSignup["grade"] | "">("");
  const [board, setBoard] = useState<BetaSignup["board"] | "">("");
  const [otherBoard, setOtherBoard] = useState("");
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [heardFrom, setHeardFrom] = useState<NonNullable<BetaSignup["heardFrom"]> | "">("");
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
    if (!grade) e.grade = "Choose your child's class.";
    if (!board) e.board = "Choose a school board.";
    else if (board === "Other" && !otherBoard.trim()) e.board = "Which board?";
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
    if (Object.keys(e).length || !grade || !board || !heardFrom) {
      focusFirstError();
      return;
    }
    setStatus("sending");
    try {
      await submitBetaSignup({
        name,
        whatsapp: normalisePhone(phone),
        grade,
        board,
        otherBoard,
        // In the form's own order, whatever order they were ticked in.
        subjects: SUBJECTS.filter((s) => subjects.includes(s)),
        heardFrom,
        otherHeardFrom,
      });
      setStatus("done");
    } catch {
      setStatus("error");
    }
  };

  /** Same parent, another child: keep their details, pick class, board and subjects again. */
  const addAnother = () => {
    setGrade("");
    setBoard("");
    setOtherBoard("");
    setSubjects([]);
    setErrors({});
    setStatus("idle");
  };

  if (status === "done") {
    return (
      <FormSuccess
        title="You're on the list!"
        art={SCHOOL_SENT_ART}
        message={<>We&apos;ll WhatsApp your invite to +91 {normalisePhone(phone)} soon.</>}
      >
        <Link href="/" className={PRIMARY_LINK}>
          Back to Zoovi
        </Link>
        <Button variant="outline" size="lg" fullWidth onClick={addAnother}>
          + Add another child
        </Button>
      </FormSuccess>
    );
  }

  return (
    <form ref={formRef} onSubmit={onSubmit} noValidate className="space-y-8">
      <FormSection title="About you">
        <div className="grid gap-5 sm:grid-cols-2">
          <TextField
            id="invite-name"
            label="Your full name"
            value={name}
            onChange={(e) => (setName(e.target.value), clear("name"))}
            error={errors.name}
            autoComplete="name"
          />
          <TextField
            id="invite-phone"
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
      </FormSection>

      <FormSection title="About your child">
        <ChipGroup id="invite-grade" legend="Child's class" error={errors.grade}>
          {GRADES.map((g) => (
            <Chip key={g} type="radio" name="grade" checked={grade === g} onChange={() => (setGrade(g), clear("grade"))}>
              {g.replace("Grade ", "Class ")}
            </Chip>
          ))}
        </ChipGroup>

        <ChipGroup id="invite-board" legend="School board" error={board === "Other" ? undefined : errors.board}>
          {BOARDS.map((b) => (
            <Chip key={b} type="radio" name="board" checked={board === b} onChange={() => (setBoard(b), clear("board"))}>
              {b}
            </Chip>
          ))}
        </ChipGroup>
        {board === "Other" ? (
          <TextField
            id="invite-other-board"
            label="Other board"
            value={otherBoard}
            onChange={(e) => (setOtherBoard(e.target.value), clear("board"))}
            error={errors.board}
          />
        ) : null}
      </FormSection>

      <FormSection title="Learning preferences">
        <ChipGroup id="invite-subjects" legend="Subjects" hint="Pick all that apply." error={errors.subjects}>
          {SUBJECTS.map((s) => (
            <Chip
              key={s}
              type="checkbox"
              name="subjects"
              checked={subjects.includes(s)}
              onChange={() => {
                setSubjects((prev) => (prev.includes(s) ? prev.filter((x) => x !== s) : [...prev, s]));
                clear("subjects");
              }}
            >
              {s}
            </Chip>
          ))}
        </ChipGroup>

        <ChipGroup
          id="invite-heard-from"
          legend="How did you hear about us?"
          error={heardFrom === "Other" ? undefined : errors.heardFrom}
        >
          {HEARD_FROM.map((h) => (
            <Chip
              key={h}
              type="radio"
              name="heardFrom"
              checked={heardFrom === h}
              onChange={() => (setHeardFrom(h), clear("heardFrom"))}
            >
              {h}
            </Chip>
          ))}
        </ChipGroup>
        {heardFrom === "Other" ? (
          <TextField
            id="invite-other-heard-from"
            label="Where did you hear about us"
            value={otherHeardFrom}
            onChange={(e) => (setOtherHeardFrom(e.target.value), clear("heardFrom"))}
            error={errors.heardFrom}
          />
        ) : null}
      </FormSection>

      <div className="space-y-5 border-t border-border pt-6">
        <CheckboxField id="invite-consent" checked={consent} onCheckedChange={(v) => (setConsent(v), clear("consent"))} error={errors.consent}>
          Yes, GenEd can contact me on WhatsApp about my invite and ask for feedback.
        </CheckboxField>

        {status === "error" ? <FormAlert>Couldn&apos;t send. Please check your connection and try again.</FormAlert> : null}

        <Button type="submit" size="lg" fullWidth loading={status === "sending"}>
          Request my invite
        </Button>

        <p className="text-center text-sm text-ink-mid">
          Teacher or school?{" "}
          <Link href="/get-an-invite/educators" className={TEXT_LINK}>
            Educator invite
          </Link>
          <span aria-hidden="true" className="mx-2">
            ·
          </span>
          <Link href="/faq#parents" className={TEXT_LINK}>
            Read the FAQs
          </Link>
        </p>
      </div>
    </form>
  );
}
