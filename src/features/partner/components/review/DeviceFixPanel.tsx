"use client";

/**
 * Under a question the Zoovi device can't show: why, in one sentence, and the fix already made. A too-long question gets its
 * shorter version fetched the moment the card is shown, so the partner reads Before → After and takes it with one click; any
 * other refusal gets the one edit that fixes it, or a device-ready replacement from Zoovi. Nothing is a dead end: a suggestion
 * that can't be made opens the editor instead.
 */
import { useEffect, useState } from "react";
import { ArrowDown, Check, Loader2, PenLine, Smartphone, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { DeviceQuestionEditor, limitsFor } from "../DeviceQuestionEditor";
import { QuestionForm } from "./forms";
import { chip } from "./cards";
import { refusalAdvice, refusalOf } from "./deviceFix";
import type { ReviewModel } from "./useReviewModel";
import type { BankQuestion } from "../../types/sources";

/** Needed: the chapter can't be finished on the device without it. Optional: it only adds a spare. */
export function DeviceNeedTag({ needed }: { needed: boolean }) {
  return needed ? (
    <span
      className={`${chip} bg-amber-100 text-amber-900`}
      title="This question's concept can't be finished on the Zoovi device yet. Fixing it makes the chapter device-ready."
    >
      Needed for the device
    </span>
  ) : (
    <span
      className={`${chip} bg-[#1D6315]/5 text-[#1D6315]/55`}
      title="Its concept already works on the device. Fixing this one only adds a spare."
    >
      Optional fix
    </span>
  );
}

/** Words of ``after`` not in ``before``, marked, so a shortened text shows what changed at a glance. */
function changedWords(before: string, after: string): { word: string; changed: boolean }[] {
  const a = before.split(/\s+/).filter(Boolean);
  const b = after.split(/\s+/).filter(Boolean);
  // Longest common subsequence over words: short texts, so the table stays tiny.
  const t = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--)
    for (let j = b.length - 1; j >= 0; j--)
      t[i][j] = a[i] === b[j] ? t[i + 1][j + 1] + 1 : Math.max(t[i + 1][j], t[i][j + 1]);
  const out: { word: string; changed: boolean }[] = [];
  let i = 0;
  let j = 0;
  while (j < b.length) {
    if (i < a.length && a[i] === b[j]) {
      out.push({ word: b[j], changed: false });
      i++;
      j++;
    } else if (i < a.length && t[i + 1][j] >= t[i][j + 1]) i++;
    else out.push({ word: b[j++], changed: true });
  }
  return out;
}

function Count({ n, max }: { n: number; max?: number }) {
  if (!max) return null;
  return (
    <span className={`shrink-0 text-[10.5px] font-black tabular-nums ${n > max ? "text-red-700" : "text-emerald-700"}`}>
      {n}/{max}
    </span>
  );
}

function BeforeAfter({
  label,
  before,
  after,
  max,
}: {
  label: string;
  before: string;
  after: string;
  max?: number;
}) {
  if (before === after) return null;
  return (
    <div className="flex flex-col gap-1">
      <p className="text-[10.5px] font-black uppercase tracking-[0.12em] text-[#1D6315]/40">{label}</p>
      <p className="flex items-start gap-2 text-[12.5px] text-[#1D6315]/45">
        <span className="min-w-0 flex-1 line-through decoration-[#1D6315]/25">{before}</span>
        <Count n={before.length} max={max} />
      </p>
      <ArrowDown size={12} className="text-[#1D6315]/30" aria-hidden />
      <p className="flex items-start gap-2 text-[13.5px] font-semibold text-[#1D6315]">
        <span className="min-w-0 flex-1">
          {changedWords(before, after).map((w, i) => (
            <span key={i}>
              {i > 0 && " "}
              {w.changed ? <mark className="rounded bg-emerald-100 px-0.5 text-[#1D6315]">{w.word}</mark> : w.word}
            </span>
          ))}
        </span>
        <Count n={after.length} max={max} />
      </p>
    </div>
  );
}

export function DeviceFixPanel({
  q,
  model,
  needed,
  /** In the deck the card's own bar accepts or rejects; elsewhere this panel offers keeping it app-only. */
  offerKeep = true,
}: {
  q: BankQuestion;
  model: ReviewModel;
  needed: boolean;
  offerKeep?: boolean;
}) {
  const advice = refusalAdvice(q, model.limits);
  const [editing, setEditing] = useState<null | "text" | "full">(null);
  const [asked, setAsked] = useState(false);
  const shorten = advice.how === "shorten";
  const suggestion = shorten ? model.suggestion(q) : undefined;
  const { prefetchSuggestion } = model;
  useEffect(() => {
    if (shorten) prefetchSuggestion(q);
  }, [shorten, q, prefetchSuggestion]);
  const busy = model.busy === q.question_id;
  const body = q.question.body;
  const { stem, entry } = limitsFor(q, model.limits);
  const ready = suggestion?.status === "ready" ? suggestion.s : null;

  const keep = offerKeep && (
    <Button
      size="sm"
      variant="tertiary"
      disabled={busy}
      title="It still counts in the app; it just won't be on the device."
      onClick={() => void (q.state === "draft" ? model.acceptAppOnly(q) : model.keepAppOnly(q))}
    >
      {q.state === "draft" ? "Accept as app-only" : "Keep app-only"}
    </Button>
  );

  return (
    <section
      aria-label="Fix for the Zoovi device"
      className={`flex flex-col gap-3 rounded-2xl border px-4 py-3.5 ${
        needed ? "border-amber-200 bg-amber-50/60" : "border-[#1D6315]/8 bg-[#F7F4EA]/70"
      }`}
    >
      <div className="flex flex-wrap items-center gap-2">
        <Smartphone size={15} className={needed ? "text-amber-700" : "text-[#1D6315]/45"} aria-hidden />
        <p className="text-[13px] font-black text-[#1D6315]">Not on the Zoovi device yet</p>
        <DeviceNeedTag needed={needed} />
      </div>
      <p className="text-[12.5px] text-[#1D6315]/75">{advice.text}</p>

      {editing === "text" ? (
        <DeviceQuestionEditor
          sourceId={model.sourceId}
          q={q}
          limits={model.limits}
          refusal={refusalOf(q)}
          initial={ready ? { prompt: ready.prompt, options: ready.options } : undefined}
          saveLabel="Save & accept"
          onSaved={(pkg) => {
            setEditing(null);
            void model.fixSaved(q, pkg);
          }}
          onCancel={() => setEditing(null)}
        />
      ) : editing === "full" ? (
        <div className="rounded-2xl bg-white p-3">
          <QuestionForm
            lockPlace
            initial={body}
            sections={model.sections}
            concepts={model.concepts}
            submitLabel="Save & accept"
            onDone={(edited) => {
              setEditing(null);
              void model.editAndAccept(q, edited);
            }}
            onCancel={() => setEditing(null)}
          />
        </div>
      ) : shorten ? (
        !suggestion || suggestion.status === "loading" ? (
          <p role="status" className="flex items-center gap-2 text-[12.5px] font-bold text-[#1D6315]/55">
            <Loader2 size={14} className="animate-spin" aria-hidden /> Making a shorter version…
          </p>
        ) : ready ? (
          <>
            <div className="flex flex-col gap-3 rounded-xl bg-white px-3.5 py-3">
              <BeforeAfter label="Question" before={body.prompt} after={ready.prompt} max={stem} />
              {(body.options ?? []).map((o, i) => (
                <BeforeAfter key={i} label={`Choice ${i + 1}`} before={o} after={ready.options?.[i] ?? o} max={entry} />
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                size="sm"
                leadingIcon={<Check size={14} />}
                loading={busy}
                onClick={() => void model.applyShorter(q, ready)}
              >
                Use shorter version & accept
              </Button>
              <Button size="sm" variant="outline" leadingIcon={<PenLine size={14} />} onClick={() => setEditing("text")}>
                Change it
              </Button>
              {keep}
            </div>
          </>
        ) : (
          <>
            <p className="text-[12px] text-[#1D6315]/60">{suggestion.status === "none" && suggestion.why}</p>
            <div className="flex flex-wrap items-center gap-2">
              <Button size="sm" leadingIcon={<PenLine size={14} />} onClick={() => setEditing("text")}>
                Shorten it
              </Button>
              {keep}
            </div>
          </>
        )
      ) : advice.how === "edit" ? (
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" leadingIcon={<PenLine size={14} />} onClick={() => setEditing("full")}>
            Edit for the device
          </Button>
          {keep}
        </div>
      ) : asked || model.writingFor(q.section_key) ? (
        <div className="flex flex-wrap items-center gap-2">
          <p role="status" className="flex-1 text-[12.5px] font-bold text-violet-800">
            {asked
              ? "Zoovi is writing a device-ready one. It arrives in this step marked New."
              : "Zoovi is already writing new questions for this step. They arrive marked New; if none fits the device, ask again then."}
          </p>
          {keep}
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            leadingIcon={<Sparkles size={14} />}
            loading={model.busy === `more:${q.section_key}`}
            onClick={() =>
              void model
                .ask(q.section_key, [`Write a version that fits the Zoovi device: ${advice.text}`])
                .then((ok) => ok && setAsked(true))
            }
          >
            Ask Zoovi for a device-ready one
          </Button>
          {keep}
        </div>
      )}
    </section>
  );
}
