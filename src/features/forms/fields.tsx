"use client";

import { useEffect, useRef, useState, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes } from "react";
import { AlertCircle, Check, ChevronDown, Eye, EyeOff } from "lucide-react";

import { Button } from "@/components/ui/Button";
import { MomentArt } from "@/components/shared/MomentArt";
import type { MomentArtSrc } from "@/features/student/theme/momentArt";

export { PRIMARY_LINK, SECONDARY_LINK, TEXT_LINK } from "./styles";

/*
 * The field kit shared by the auth and invite pages (AuthLayout). Every field wires its own label, error and hint:
 * `htmlFor`/`id`, `aria-invalid`, and `aria-describedby` pointing at the error (and hint), so a screen reader reads
 * the problem when the field gets focus. Inputs are 16px so iOS doesn't zoom on focus, and 48px tall.
 *
 * Focus: an ink border plus a lime halo. The ink border alone clears the 3:1 contrast a focus indicator needs; the
 * lime is the brand accent on top of it.
 */

export const LABEL = "mb-2 block text-sm font-bold text-ink";
const CONTROL =
  "block h-12 w-full rounded-[var(--radius-control)] border bg-white px-4 text-base text-ink transition-[border-color,box-shadow] duration-150 placeholder:text-muted focus:border-ink focus:outline-none focus:ring-[3px] focus:ring-accent/70 disabled:cursor-not-allowed disabled:opacity-60";
const tone = (invalid: boolean) => (invalid ? "border-danger-ink" : "border-muted/80 hover:border-ink");

/** ids for a field's error and hint lines, joined for aria-describedby. */
function describedBy(id: string, error?: string, hint?: ReactNode) {
  return [error ? `${id}-error` : null, hint ? `${id}-hint` : null].filter(Boolean).join(" ") || undefined;
}

export function FieldError({ id, children }: { id: string; children?: string }) {
  if (!children) return null;
  return (
    <p id={id} className="mt-2 flex items-start gap-1.5 text-sm font-semibold text-danger-ink">
      <AlertCircle size={16} aria-hidden className="mt-0.5 shrink-0" />
      {children}
    </p>
  );
}

function FieldHint({ id, children }: { id: string; children?: ReactNode }) {
  if (!children) return null;
  return (
    <p id={id} className="mt-2 text-sm text-muted">
      {children}
    </p>
  );
}

type TextFieldProps = {
  id: string;
  label: string;
  error?: string;
  hint?: ReactNode;
  /** Fixed text inside the field's left edge, e.g. "+91". */
  prefix?: string;
} & Omit<InputHTMLAttributes<HTMLInputElement>, "id" | "prefix">;

/** A labelled text input. Pass `onChange` as usual; the event is the native one. */
export function TextField({ id, label, error, hint, prefix, className = "", ...rest }: TextFieldProps) {
  const input = (
    <input
      id={id}
      aria-invalid={error ? true : undefined}
      aria-describedby={describedBy(id, error, hint)}
      className={`${CONTROL} ${tone(!!error)} ${prefix ? "pl-14" : ""} ${className}`}
      {...rest}
    />
  );
  return (
    <div>
      <label htmlFor={id} className={LABEL}>
        {label}
      </label>
      {prefix ? (
        <div className="relative">
          <span aria-hidden className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-base font-bold text-muted">
            {prefix}
          </span>
          {input}
        </div>
      ) : (
        input
      )}
      <FieldHint id={`${id}-hint`}>{hint}</FieldHint>
      <FieldError id={`${id}-error`}>{error}</FieldError>
    </div>
  );
}

/** A password input with a show/hide toggle (a real, focusable button that says what it will do). */
export function PasswordField({ id, label, error, hint, className = "", ...rest }: Omit<TextFieldProps, "prefix" | "type">) {
  const [visible, setVisible] = useState(false);
  return (
    <div>
      <label htmlFor={id} className={LABEL}>
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          type={visible ? "text" : "password"}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy(id, error, hint)}
          className={`${CONTROL} ${tone(!!error)} pr-14 ${className}`}
          {...rest}
        />
        <Button
          variant="tertiary"
          size="sm"
          iconOnly
          aria-label={visible ? "Hide password" : "Show password"}
          aria-pressed={visible}
          aria-controls={id}
          onClick={() => setVisible((v) => !v)}
          className="absolute right-1.5 top-1/2 -translate-y-1/2 text-muted hover:text-ink"
        >
          {visible ? <EyeOff size={20} aria-hidden /> : <Eye size={20} aria-hidden />}
        </Button>
      </div>
      <FieldHint id={`${id}-hint`}>{hint}</FieldHint>
      <FieldError id={`${id}-error`}>{error}</FieldError>
    </div>
  );
}

type SelectFieldProps<T extends string> = {
  id: string;
  label: string;
  value: T | "";
  onValueChange: (value: T) => void;
  options: readonly T[];
  placeholder: string;
  error?: string;
} & Omit<SelectHTMLAttributes<HTMLSelectElement>, "id" | "value" | "onChange">;

export function SelectField<T extends string>({
  id,
  label,
  value,
  onValueChange,
  options,
  placeholder,
  error,
  ...rest
}: SelectFieldProps<T>) {
  return (
    <div>
      <label htmlFor={id} className={LABEL}>
        {label}
      </label>
      <div className="relative">
        <select
          id={id}
          value={value}
          onChange={(event) => onValueChange(event.target.value as T)}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy(id, error)}
          className={`${CONTROL} ${tone(!!error)} appearance-none pr-11 ${value ? "" : "text-muted"}`}
          {...rest}
        >
          <option value="" disabled>
            {placeholder}
          </option>
          {options.map((option) => (
            <option key={option} value={option} className="text-ink">
              {option}
            </option>
          ))}
        </select>
        <ChevronDown size={18} aria-hidden className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-muted" />
      </div>
      <FieldError id={`${id}-error`}>{error}</FieldError>
    </div>
  );
}

/**
 * A pill toggle around a native radio/checkbox, so keyboard, screen readers and form semantics come for free.
 * Selected: a 60% lime fill (ink text on it is 5.1:1; on full lime it would be 4.1:1), an ink border and a tick.
 */
export function Chip({
  type,
  name,
  checked,
  onChange,
  children,
}: {
  type: "radio" | "checkbox";
  name: string;
  checked: boolean;
  onChange: () => void;
  children: ReactNode;
}) {
  return (
    <label
      className={`relative inline-flex min-h-10 cursor-pointer select-none items-center gap-1.5 rounded-full border px-4 py-2 text-sm font-bold transition-colors duration-150 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ink ${
        checked ? "border-ink bg-accent/60 text-ink" : "border-muted/80 bg-white text-ink hover:border-ink"
      }`}
    >
      <input type={type} name={name} checked={checked} onChange={onChange} className="sr-only" />
      {checked ? <Check size={15} strokeWidth={3} aria-hidden /> : null}
      {children}
    </label>
  );
}

/** A group of chips with its legend and error. `data-invalid` lets useFirstErrorFocus land on its first chip. */
export function ChipGroup({
  id,
  legend,
  error,
  hint,
  children,
}: {
  id: string;
  legend: string;
  error?: string;
  hint?: ReactNode;
  children: ReactNode;
}) {
  return (
    <fieldset data-invalid={error ? "" : undefined} aria-describedby={describedBy(id, error, hint)}>
      <legend className={LABEL}>{legend}</legend>
      <div className="flex flex-wrap gap-2">{children}</div>
      <FieldHint id={`${id}-hint`}>{hint}</FieldHint>
      <FieldError id={`${id}-error`}>{error}</FieldError>
    </fieldset>
  );
}

/** A single checkbox with its sentence as the label, e.g. consent. */
export function CheckboxField({
  id,
  checked,
  onCheckedChange,
  error,
  children,
}: {
  id: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div>
      <div className="flex items-start gap-3">
        <input
          id={id}
          type="checkbox"
          checked={checked}
          onChange={(e) => onCheckedChange(e.target.checked)}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy(id, error)}
          className="mt-0.5 h-5 w-5 shrink-0 cursor-pointer rounded accent-[var(--primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
        />
        <label htmlFor={id} className="cursor-pointer text-sm leading-snug text-ink-mid">
          {children}
        </label>
      </div>
      <FieldError id={`${id}-error`}>{error}</FieldError>
    </div>
  );
}

/** A titled group of fields inside a form. */
export function FormSection({ title, children }: { title: string; children: ReactNode }) {
  const id = `section-${title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
  return (
    <section aria-labelledby={id} className="space-y-5 border-t border-border pt-6 first:border-t-0 first:pt-0">
      <h2 id={id} className="text-xl leading-tight text-ink">
        {title}
      </h2>
      {children}
    </section>
  );
}

/** A form-level problem (server error, failed send). Announced as soon as it appears. */
export function FormAlert({ children }: { children: ReactNode }) {
  return (
    <div
      role="alert"
      className="flex items-start gap-2.5 rounded-[var(--radius-control)] border border-danger-ink/30 bg-danger-bg px-4 py-3 text-sm font-semibold text-danger-ink"
    >
      <AlertCircle size={18} aria-hidden className="mt-0.5 shrink-0" />
      <div>{children}</div>
    </div>
  );
}

/**
 * The end state of a form: a render (or a lime tick), ink headline (focused when it appears), message and next
 * actions.
 */
export function FormSuccess({
  title,
  message,
  art,
  children,
}: {
  title: string;
  message: ReactNode;
  /** A moment render to play instead of the tick, e.g. the mailbox for a sent invite. */
  art?: MomentArtSrc;
  children?: ReactNode;
}) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => headingRef.current?.focus(), []);
  return (
    <div role="status" className="flex flex-col items-center py-6 text-center">
      {art ? (
        <MomentArt art={art} width={200} />
      ) : (
        <span className="grid h-16 w-16 place-items-center rounded-full bg-accent text-ink">
          <Check size={30} strokeWidth={3} aria-hidden />
        </span>
      )}
      <h2 ref={headingRef} tabIndex={-1} className="mt-5 text-2xl leading-tight text-ink outline-none">
        {title}
      </h2>
      <p className="mt-2 max-w-sm text-base text-ink-mid">{message}</p>
      {children ? <div className="mt-7 flex w-full flex-col gap-3">{children}</div> : null}
    </div>
  );
}
