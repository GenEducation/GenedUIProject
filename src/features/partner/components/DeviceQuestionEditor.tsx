"use client";

import { useState } from "react";
import { Sparkles } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { asError } from "@/utils/errors";
import { sourcesService } from "../services/sourcesService";
import type { BankPackage, BankQuestion, DeviceLimits } from "../types/sources";

/**
 * The device review's edit form for one question: its text and, for a choice question, its choices, each with a live count
 * against the device's limit for that answer type. "Suggest a shorter version" asks the backend for one (one small model call,
 * nothing stored) and fills the fields; the partner changes what they like and saves it as an ordinary edit, which makes the
 * question a draft again until they accept it. Only the text is edited here: the answer, the key and the order stay as they are.
 */

/** The device format a learner meets for an answer kind (backend `FORMAT_OF_KIND`). */
const FORMAT_OF_KIND: Record<string, string> = {
  mcq: "single_choice",
  multi_select: "multiple_select",
  matching: "matching_pairs",
  grouping: "grouping",
  blanks: "blanks",
  sequence: "sequencing",
};

const CHOICE_KINDS = new Set(["mcq", "multi_select"]);
export const LENGTH_REFUSALS = new Set(["stem_too_long", "entry_too_long"]);

export function deviceFormat(q: BankQuestion): string | undefined {
  const body = q.question.body;
  if (body.answer_kind === "numeric") return body.entry?.mode;
  return FORMAT_OF_KIND[body.answer_kind];
}

/** The question-text and per-entry character limits the device declares for this question's answer type. */
export function limitsFor(
  q: BankQuestion,
  limits?: DeviceLimits,
): { stem?: number; entry?: number } {
  const format = deviceFormat(q);
  const f = format ? limits?.formats[format] : undefined;
  return { stem: f?.max_stem_chars, entry: f?.max_chars };
}

function Count({ n, max }: { n: number; max?: number }) {
  if (!max) return null;
  const over = n > max;
  return (
    <span
      className={`text-[11px] font-black tabular-nums ${over ? "text-red-700" : "text-emerald-700"}`}
    >
      {n} / {max}
    </span>
  );
}

const field =
  "block w-full rounded-xl border border-[#1D6315]/12 bg-white px-3 py-2 text-sm text-[#1D6315] focus:outline-none focus:border-[#287624] focus:ring-2 focus:ring-[#287624]/15";

export function DeviceQuestionEditor({
  sourceId,
  q,
  limits,
  refusal,
  onSaved,
  onCancel,
  initial,
  saveLabel = "Save changes",
}: {
  /** Start from these words (a suggestion already made) instead of the question as it stands. */
  initial?: { prompt: string; options?: string[] | null };
  saveLabel?: string;
  sourceId: string;
  q: BankQuestion;
  limits?: DeviceLimits;
  /** Why the device refuses the question now; the suggestion is offered only for a length refusal. */
  refusal: string | null;
  onSaved: (pkg: BankPackage) => void;
  onCancel: () => void;
}) {
  const body = q.question.body;
  const choice = CHOICE_KINDS.has(body.answer_kind) && !!body.options;
  const [prompt, setPrompt] = useState(initial?.prompt ?? body.prompt);
  const [options, setOptions] = useState<string[]>(initial?.options ?? body.options ?? []);
  const [busy, setBusy] = useState<"suggest" | "save" | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { stem, entry } = limitsFor(q, limits);
  const changed =
    prompt !== body.prompt ||
    (choice && options.some((o, i) => o !== body.options?.[i]));

  const suggest = async () => {
    setBusy("suggest");
    setError(null);
    setNote(null);
    try {
      const s = await sourcesService.suggestShorter(
        sourceId,
        q.question_id,
        q.version,
      );
      if (s.prompt === null) {
        setNote(
          "No shorter version keeps the question's meaning. Shorten it yourself, or reject it for the device.",
        );
        return;
      }
      setPrompt(s.prompt);
      if (choice && s.options) setOptions(s.options);
      setNote(
        "Suggestion filled in. Check that it asks the same thing, then save.",
      );
    } catch (e) {
      setError(asError(e).message || "A suggestion could not be made.");
    } finally {
      setBusy(null);
    }
  };

  const save = async () => {
    setBusy("save");
    setError(null);
    try {
      const pkg = await sourcesService.editQuestion(
        sourceId,
        q.question_id,
        q.version,
        {
          body: { ...body, prompt, ...(choice ? { options } : {}) },
          meta: q.question.meta,
        },
      );
      onSaved(pkg);
    } catch (e) {
      setError(asError(e).message || "The change could not be saved.");
      setBusy(null);
    }
  };

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-[#287624]/25 bg-[#F7F4EA] p-4">
      <label className="block text-[12.5px] font-semibold text-[#1D6315]">
        <span className="flex items-center justify-between gap-2">
          Question text <Count n={prompt.length} max={stem} />
        </span>
        <textarea
          className={`${field} mt-1.5 min-h-24`}
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
        />
      </label>
      {choice &&
        options.map((o, i) => (
          <label
            key={i}
            className="block text-[12.5px] font-semibold text-[#1D6315]"
          >
            <span className="flex items-center justify-between gap-2">
              Choice {i + 1}
              {i === body.correct_option_index ||
              body.correct_option_indexes?.includes(i)
                ? " (correct)"
                : ""}
              <Count n={o.length} max={entry} />
            </span>
            <input
              className={`${field} mt-1.5`}
              value={o}
              onChange={(e) =>
                setOptions(
                  options.map((x, j) => (j === i ? e.target.value : x)),
                )
              }
            />
          </label>
        ))}
      {!choice && refusal === "entry_too_long" && (
        <p className="text-xs text-amber-800">
          The long entry is part of how this question is marked, so it is not
          changed here. Edit the full question in Questions, or reject it for
          the device.
        </p>
      )}
      {note && <p className="text-xs text-[#1D6315]/75">{note}</p>}
      {error && (
        <p role="alert" className="text-xs text-red-700">
          {error}
        </p>
      )}
      <p className="text-[11px] text-[#1D6315]/55">
        {saveLabel === "Save changes" &&
          "Saving makes it a draft again; accept it afterwards so it counts. "}
        Symbols such as × or ½ are written in plain characters on the device and
        count that way.
      </p>
      <div className="flex flex-wrap gap-2">
        {refusal && LENGTH_REFUSALS.has(refusal) && (
          <Button
            size="sm"
            variant="secondary"
            leadingIcon={<Sparkles size={14} />}
            loading={busy === "suggest"}
            disabled={busy !== null}
            onClick={suggest}
          >
            Suggest a shorter version
          </Button>
        )}
        <Button
          size="sm"
          loading={busy === "save"}
          disabled={busy !== null || !changed || !prompt.trim()}
          onClick={save}
        >
          {saveLabel}
        </Button>
        <Button size="sm" variant="tertiary" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </div>
  );
}
