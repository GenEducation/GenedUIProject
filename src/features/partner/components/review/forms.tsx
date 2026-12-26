"use client";

/**
 * The question form and the printed-question answer fields, shared by every part of the review. Moved here unchanged from the
 * old authoring popup.
 */
import { useState } from "react";
import { Check, PenLine } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { enterToSubmit, submitFormOnEnter } from "@/utils/enterToSubmit";
import { removedReason } from "../../utils/ingestionPath";
import {
  FormatFields,
  KIND_LABEL,
  formatProblem,
  keyFields,
  textsOf,
} from "../QuestionFormats";
import type {
  AddedAnswerKind,
  AddedQuestion,
  AuthoringConcept,
  AuthoringResponse,
  PrintedAnswer,
  PrintedQuestion,
  RemovedQuestion,
} from "../../types/sources";

/** A printed question's key while being typed: the chosen option, a number, or accepted words (one per line). */
export interface AnswerDraft {
  kind: "option" | "numeric" | "words";
  value: string;
  concept: string;
}

const lines = (s: string) =>
  s
    .split("\n")
    .map((x) => x.trim())
    .filter(Boolean);
export const newId = () =>
  globalThis.crypto?.randomUUID?.() ??
  `q-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
export function draftOf(
  q: RemovedQuestion,
  a: PrintedAnswer | undefined,
): AnswerDraft {
  const concept = a?.concept_key ?? "";
  if (q.options.length)
    return {
      kind: "option",
      value: a?.correct_option_index?.toString() ?? "",
      concept,
    };
  if (a?.accepted_answers)
    return { kind: "words", value: a.accepted_answers.join("\n"), concept };
  return {
    kind: q.reason === "answer_check_disagreed" ? "numeric" : "words",
    value: a?.expected_numeric ?? "",
    concept,
  };
}

/** The key to save, or null while the draft is incomplete. */
/** One card per printed question. A run can list the same question twice, once per reason it was removed (an open question
 * whose answer is also in a recording); the partner answers it once, under its `item_key`. */
export function uniqueRemoved(removed: RemovedQuestion[]): RemovedQuestion[] {
  const byKey = new Map<string, RemovedQuestion>();
  for (const q of removed) {
    const seen = byKey.get(q.item_key);
    byKey.set(
      q.item_key,
      seen
        ? { ...seen, needs_concept: seen.needs_concept || q.needs_concept }
        : q,
    );
  }
  return [...byKey.values()];
}

export function answerOf(
  q: RemovedQuestion,
  d: AnswerDraft,
): PrintedAnswer | null {
  if (q.needs_concept && !d.concept) return null;
  const concept = d.concept ? { concept_key: d.concept } : {};
  if (d.kind === "option")
    return d.value === ""
      ? null
      : { correct_option_index: Number(d.value), ...concept };
  if (d.kind === "numeric")
    return d.value.trim()
      ? { expected_numeric: d.value.trim(), ...concept }
      : null;
  const words = lines(d.value);
  return words.length ? { accepted_answers: words, ...concept } : null;
}

/** Why an added question cannot be saved yet, or null when it can. */
export function addedProblem(q: AddedQuestion): string | null {
  if (!q.section_key || !q.concept_key)
    return "Choose the part of the chapter and the concept it checks.";
  if (q.prompt.trim().length < 3) return "Write the question.";
  return formatProblem(q);
}

export function blank(
  section: string,
  concepts: AuthoringConcept[],
): AddedQuestion {
  return {
    id: newId(),
    section_key: section,
    concept_key: concepts.find((c) => c.section_key === section)?.key ?? "",
    prompt: "",
    answer_kind: "mcq",
    origin: "partner",
  };
}

export const field =
  "w-full rounded-xl border border-[#1D6315]/15 bg-white px-3 py-2 text-sm text-[#1D6315] transition-colors focus:outline-none focus:border-[#287624]/60 focus:ring-2 focus:ring-[#287624]/10";
/** A native select drawn like the fields around it, with its own chevron. */
export const selectField = `${field} appearance-none pr-9 bg-no-repeat bg-[length:14px] bg-[position:right_0.75rem_center] bg-[url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23122D30' stroke-opacity='.5' stroke-width='2.5' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E")]`;
export const label =
  "text-[10px] font-black uppercase tracking-widest text-[#1D6315]/50";

/** Enter submits the select's form; outside one, it calls `onEnter`. */
export function ConceptSelect({
  concepts,
  value,
  onChange,
  onEnter,
}: {
  concepts: AuthoringConcept[];
  value: string;
  onChange: (v: string) => void;
  onEnter?: () => void;
}) {
  return (
    <label className="flex flex-col gap-1">
      <span className={label}>Concept it checks</span>
      <select
        className={selectField}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.currentTarget.form) return submitFormOnEnter(e);
          if (e.key !== "Enter" || !onEnter) return;
          e.preventDefault();
          onEnter();
        }}
      >
        <option value="">Choose a concept…</option>
        {concepts.map((c) => (
          <option key={c.key} value={c.key}>
            {c.title}
          </option>
        ))}
      </select>
    </label>
  );
}

export function RemovedCard({
  question,
  concepts,
  draft,
  onChange,
  onSubmit,
  onRewrite,
}: {
  question: RemovedQuestion;
  concepts: AuthoringConcept[];
  draft: AnswerDraft;
  onChange: (d: AnswerDraft) => void;
  /** Enter in an answer (not the one-per-line box) saves. */
  onSubmit?: () => void;
  /** Rewrite it as a question learners answer without typing (backend ADR 0045): opens the form with `replaces` set. */
  onRewrite?: () => void;
}) {
  const done = !!answerOf(question, draft);
  const saveOnEnter = (e: React.KeyboardEvent) => {
    if (e.key !== "Enter" || !onSubmit || e.nativeEvent.isComposing) return;
    e.preventDefault();
    onSubmit();
  };
  return (
    <article
      aria-label={question.prompt}
      className={`rounded-2xl bg-white border p-4 flex flex-col gap-3 transition-colors ${done ? "border-emerald-300" : "border-[#1D6315]/5"}`}
    >
      <div className="flex items-start gap-3">
        <p className="flex-1 text-sm font-bold text-[#1D6315] whitespace-pre-line">
          {question.prompt}
        </p>
        <span
          className={`shrink-0 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-black uppercase tracking-widest ${
            done
              ? "bg-emerald-50 text-emerald-700"
              : "bg-[#1D6315]/5 text-[#1D6315]/45"
          }`}
        >
          {done && <Check size={11} aria-hidden />}
          {done ? "Answered" : "Optional"}
        </span>
      </div>
      {onRewrite && (
        <div>
          <Button
            size="sm"
            variant="outline"
            leadingIcon={<PenLine size={14} />}
            onClick={onRewrite}
          >
            Rewrite without typing
          </Button>
        </div>
      )}
      <p className="text-[11px] text-[#1D6315]/50">
        {removedReason(question.reason)}
        {question.run_key ? ` · Zoovi read “${question.run_key}”` : ""}
      </p>
      {question.options.length > 0 ? (
        <fieldset className="flex flex-col gap-1.5">
          <legend className={`${label} mb-1.5`}>Correct choice</legend>
          {question.options.map((o, i) => {
            const picked = draft.value === String(i);
            return (
              <label
                key={i}
                className={`flex cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2 text-sm transition-colors ${
                  picked
                    ? "border-[#287624] bg-[#E8F0CC]/50 text-[#1D6315] font-bold"
                    : "border-[#1D6315]/10 text-[#1D6315] hover:border-[#1D6315]/25"
                }`}
              >
                <input
                  type="radio"
                  className="accent-[#287624]"
                  name={`opt-${question.item_key}`}
                  checked={picked}
                  onChange={() => onChange({ ...draft, value: String(i) })}
                  onKeyDown={saveOnEnter}
                />
                {o}
              </label>
            );
          })}
        </fieldset>
      ) : (
        <div className="flex flex-col gap-2">
          <div
            role="group"
            aria-label="Answer type"
            className="inline-flex self-start rounded-xl bg-[#1D6315]/5 p-0.5"
          >
            {(["numeric", "words"] as const).map((k) => (
              // eslint-disable-next-line no-restricted-syntax -- one half of a segmented toggle.
              <button
                key={k}
                type="button"
                aria-pressed={draft.kind === k}
                onClick={() => onChange({ ...draft, kind: k })}
                className={`rounded-[10px] px-3 py-1 text-xs font-bold transition-colors ${
                  draft.kind === k
                    ? "bg-white text-[#1D6315] shadow-sm"
                    : "text-[#1D6315]/50 hover:text-[#1D6315]"
                }`}
              >
                {k === "numeric" ? "A number" : "Words"}
              </button>
            ))}
          </div>
          <label className="flex flex-col gap-1">
            <span className={label}>
              {draft.kind === "numeric"
                ? "The answer"
                : "Answers to accept (one per line)"}
            </span>
            {draft.kind === "numeric" ? (
              <input
                className={field}
                inputMode="decimal"
                value={draft.value}
                onChange={(e) => onChange({ ...draft, value: e.target.value })}
                onKeyDown={saveOnEnter}
              />
            ) : (
              <textarea
                className={field}
                rows={2}
                value={draft.value}
                onChange={(e) => onChange({ ...draft, value: e.target.value })}
              />
            )}
          </label>
        </div>
      )}
      {question.needs_concept && (
        <ConceptSelect
          concepts={concepts}
          value={draft.concept}
          onChange={(concept) => onChange({ ...draft, concept })}
          onEnter={onSubmit}
        />
      )}
    </article>
  );
}

/** A kept printed question opened for editing: same concept and words, its answer kept, and `replaces` naming it. */
export function fromPrinted(
  p: PrintedQuestion,
  concepts: AuthoringConcept[],
): AddedQuestion {
  const base: AddedQuestion = {
    id: newId(),
    section_key: p.section_key,
    concept_key:
      p.concept_key ??
      concepts.find((c) => c.section_key === p.section_key)?.key ??
      "",
    prompt: p.prompt,
    answer_kind: p.options.length >= 2 ? "mcq" : "numeric",
    replaces: p.item_key,
    origin: "partner",
  };
  if (base.answer_kind === "mcq") return { ...base, options: p.options };
  return {
    ...base,
    expected_numeric: p.expected_numeric ?? "",
    entry: { mode: "number_line", min: "0", max: "1", step: "1/4" },
  };
}

export function QuestionForm({
  initial,
  sections,
  concepts,
  onDone,
  onCancel,
  submitLabel,
  lockPlace = false,
  kinds = Object.keys(KIND_LABEL) as AddedAnswerKind[],
}: {
  initial: AddedQuestion;
  /** The question's step and concept are already decided (a goal's own question, or one of Zoovi's): don't ask again. */
  lockPlace?: boolean;
  sections: AuthoringResponse["sections"];
  concepts: AuthoringConcept[];
  onDone: (q: AddedQuestion) => void;
  /** The submit button's text; by default it says what saving does for a new or AI-drafted question. */
  submitLabel?: string;
  onCancel: () => void;
  /** The answer types offered; all of them by default. */
  kinds?: AddedAnswerKind[];
}) {
  const [q, setQ] = useState(initial);
  const [texts, setTexts] = useState(() => textsOf(initial));
  const [tried, setTried] = useState(false);
  const section = sections.find((s) => s.key === q.section_key);

  // Only the fields of the chosen format are kept, so a switched format never sends a stale key.
  const built: AddedQuestion = {
    id: q.id,
    section_key: q.section_key,
    concept_key: q.concept_key,
    prompt: q.prompt.trim(),
    answer_kind: q.answer_kind,
    origin: q.origin,
    ...(q.replaces ? { replaces: q.replaces } : {}),
    ...(q.explanation?.trim() ? { explanation: q.explanation.trim() } : {}),
    ...keyFields(q.answer_kind, texts),
  };
  const problem = addedProblem(built);

  return (
    <form
      aria-label="Write a question"
      className="rounded-2xl bg-white border-2 border-[#287624]/30 p-4 flex flex-col gap-3 shadow-[0_8px_24px_-12px_rgba(29,99,21,0.25)]"
      onSubmit={(e) => {
        e.preventDefault();
        setTried(true);
        if (!problem) onDone(built);
      }}
    >
      <p className="text-xs font-black text-[#287624]">
        {initial.replaces
          ? "Edit a printed question"
          : initial.origin === "ai_assisted"
            ? "Edit the question"
            : "New question"}
      </p>
      {!lockPlace && (
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1">
            <span className={label}>Part of the chapter</span>
            <select
              className={selectField}
              onKeyDown={submitFormOnEnter}
              value={q.section_key}
              onChange={(e) => {
                const s = e.target.value;
                setQ({
                  ...q,
                  section_key: s,
                  concept_key:
                    concepts.find((c) => c.section_key === s)?.key ?? "",
                });
              }}
            >
              {sections.map((s) => (
                <option key={s.key} value={s.key}>
                  {s.title}
                </option>
              ))}
            </select>
          </label>
          <ConceptSelect
            concepts={concepts.filter((c) => c.section_key === q.section_key)}
            value={q.concept_key}
            onChange={(concept_key) => setQ({ ...q, concept_key })}
          />
        </div>
      )}
      {!lockPlace && section?.text && (
        <details className="text-xs text-[#1D6315]/60">
          <summary className="cursor-pointer font-bold">
            Read this part of the chapter
          </summary>
          <p className="mt-2 whitespace-pre-line max-h-48 overflow-auto">
            {section.text}
          </p>
        </details>
      )}
      <label className="flex flex-col gap-1">
        <span className={label}>Question</span>
        <textarea
          className={field}
          rows={3}
          value={q.prompt}
          onChange={(e) => setQ({ ...q, prompt: e.target.value })}
          onKeyDown={enterToSubmit()}
        />
      </label>
      <label className="flex flex-col gap-1 sm:max-w-[220px]">
        <span className={label}>Answer type</span>
        <select
          className={selectField}
          onKeyDown={submitFormOnEnter}
          value={q.answer_kind}
          onChange={(e) =>
            setQ({ ...q, answer_kind: e.target.value as AddedAnswerKind })
          }
        >
          {kinds.map((k) => (
            <option key={k} value={k}>
              {KIND_LABEL[k]}
            </option>
          ))}
        </select>
      </label>
      <FormatFields
        key={q.answer_kind}
        kind={q.answer_kind}
        texts={texts}
        onTexts={setTexts}
      />
      <label className="flex flex-col gap-1">
        <span className={label}>
          Explanation of the answer (optional, for reviewers)
        </span>
        <textarea
          className={field}
          rows={2}
          value={q.explanation ?? ""}
          onChange={(e) => setQ({ ...q, explanation: e.target.value })}
        />
      </label>
      {tried && problem && (
        <p role="alert" className="text-xs font-bold text-red-700">
          {problem}
        </p>
      )}
      <div className="flex gap-2">
        <Button type="submit" size="sm">
          {submitLabel ??
            (initial.origin === "ai_assisted"
              ? "Accept question"
              : "Add question")}
        </Button>
        <Button type="button" size="sm" variant="tertiary" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
