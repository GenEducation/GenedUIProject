"use client";

/**
 * The cards of the review. ``ZooviCard`` shows one of Zoovi's questions the way a learner meets it, with its answer and (folded)
 * its reasoning; the deck puts the decision buttons under it. ``TextbookTodo`` is a printed question to answer, rewrite or give a
 * picture. ``SettledRow`` is one line in the Accepted or Rejected lane, opening to its card.
 */
import { useState } from "react";
import {
  AlertTriangle,
  BookOpen,
  Check,
  ChevronRight,
  Image as ImageIcon,
  PenLine,
  ShieldCheck,
  Smartphone,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { ACTIVITY_MODE, KIND_LABEL, keyText } from "../QuestionFormats";
import { LearnerPreview } from "../LearnerPreview";
import { QuestionDeviceChips } from "../DeviceFit";
import { PictureQuestionsPanel } from "../PictureQuestionsPanel";
import { removedReason } from "../../utils/ingestionPath";
import { RemovedCard, draftOf, type AnswerDraft } from "./forms";
import { isDoubted, type DoneItem, type DraftCount, type GoneItem } from "./model";
import type {
  AuthoringConcept,
  BankQuestion,
  BankQuestionContent,
  PictureQuestion,
  PrintedQuestion,
  RemovedQuestion,
} from "../../types/sources";

export const chip = "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-black";

const PROVENANCE: Record<BankQuestionContent["meta"]["provenance"], string> = {
  textbook_printed: "From the textbook",
  textbook_adapted: "Based on the textbook",
  original_curriculum_aligned: "Original",
  real_world_external: "Real-world fact",
};
const DIFFICULTY = { easy: "Easy", medium: "Medium", hard: "Hard" } as const;

/** Verified, or worth a second look: the one judgement a reviewer wants first. */
export function TrustBadge({ q }: { q: BankQuestion }) {
  if (q.state === "accepted")
    return (
      <span className={`${chip} bg-emerald-600 text-white`}>
        <Check size={11} aria-hidden /> Accepted
      </span>
    );
  return isDoubted(q) ? (
    <span className={`${chip} bg-amber-100 text-amber-900`}>
      <AlertTriangle size={11} aria-hidden /> Please check
    </span>
  ) : (
    <span className={`${chip} bg-emerald-50 text-emerald-700`}>
      <ShieldCheck size={11} aria-hidden /> Answer verified
    </span>
  );
}

/** One of Zoovi's questions, as the learner sees it, with its answer. No buttons: whoever shows it decides those. */
export function ZooviCard({
  q,
  fresh = false,
  count = null,
  hidePrompt = false,
}: {
  q: BankQuestion;
  fresh?: boolean;
  count?: DraftCount;
  /** The prompt is already said by whatever holds the card (an opened row). */
  hidePrompt?: boolean;
}) {
  const { body, meta } = q.question;
  const activity = body.answer_kind === "activity";
  const distractors = meta.distractors ?? [];
  const why = !!body.explanation || distractors.length > 0 || !!meta.remediation;
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-1.5">
        {fresh && <span className={`${chip} bg-violet-600 text-white`}>New</span>}
        <TrustBadge q={q} />
        <span className={`${chip} bg-[#1D6315]/5 text-[#1D6315]/60`}>{KIND_LABEL[body.answer_kind]}</span>
        <span className={`${chip} bg-[#1D6315]/5 text-[#1D6315]/60`}>{DIFFICULTY[meta.difficulty]}</span>
        <span className={`${chip} bg-[#1D6315]/5 text-[#1D6315]/60`}>{PROVENANCE[meta.provenance]}</span>
        <QuestionDeviceChips q={q} />
        {count === "repeat" && (
          <span
            className={`${chip} bg-[#1D6315]/8 text-[#1D6315]/70`}
            title="Another version of a question this step already has. Accept it as an alternative; it won't count as a different question."
          >
            Another version
          </span>
        )}
      </div>

      {!hidePrompt && (activity || body.answer_kind !== "blanks") && (
        <p className="text-[17px] font-bold leading-snug text-[#1D6315] whitespace-pre-line">{body.prompt}</p>
      )}

      {activity ? (
        <div className="flex flex-col gap-1 text-[13px] text-[#1D6315]/75">
          <p>
            <span className="font-bold text-[#1D6315]">The learner: </span>
            {ACTIVITY_MODE[body.activity_mode ?? "write"]}
          </p>
          {body.passage && <p className="whitespace-pre-line">{body.passage}</p>}
          {body.rubric && (
            <p className="whitespace-pre-line">
              <span className="font-bold text-[#1D6315]">A good answer: </span>
              {body.rubric}
            </p>
          )}
        </div>
      ) : (
        <>
          <div className="rounded-2xl bg-[#F7F4EA]/70 p-3 [zoom:0.85]">
            <LearnerPreview key={`${q.question_id}-${q.revision}`} question={body} showPrompt={false} />
          </div>
          <p className="text-[13px] text-[#1D6315]/80">
            <span className="font-black text-emerald-800">Answer · </span>
            {keyText(body)}
          </p>
        </>
      )}

      {(meta.findings?.length ?? 0) > 0 && (
        <ul aria-label="Things to check" className="rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-900 list-disc pl-7">
          {meta.findings!.map((f, i) => (
            <li key={i}>{f}</li>
          ))}
        </ul>
      )}

      {why && (
        <details className="group text-xs text-[#1D6315]/70">
          <summary className="flex w-fit cursor-pointer list-none items-center gap-1 font-bold text-[#1D6315]/50 hover:text-[#1D6315] [&::-webkit-details-marker]:hidden">
            <ChevronRight size={13} className="transition-transform group-open:rotate-90" aria-hidden />
            Why it&rsquo;s right
          </summary>
          <div className="mt-2 flex flex-col gap-2 border-l-2 border-[#1D6315]/10 pl-3">
            {body.explanation && <p>{body.explanation}</p>}
            {distractors.length > 0 && (
              <ul className="list-disc pl-5">
                {distractors.map((d, i) => (
                  <li key={i}>
                    <span className="font-bold">{d.option}</span>: {d.misconception}
                  </li>
                ))}
              </ul>
            )}
            {meta.remediation && (
              <p>
                <span className="font-bold text-[#1D6315]">If a learner gets it wrong: </span>
                {meta.remediation}
              </p>
            )}
          </div>
        </details>
      )}
    </div>
  );
}

/** The tag a textbook item carries in every lane. */
export function TextbookTag({ picture = false }: { picture?: boolean }) {
  return (
    <span className={`${chip} w-fit bg-sky-50 text-sky-800`}>
      {picture ? <ImageIcon size={11} aria-hidden /> : <BookOpen size={11} aria-hidden />}
      {picture ? "Textbook picture" : "From the textbook"}
    </span>
  );
}

/** A printed question waiting on the partner: give its answer, rewrite it without typing, or pick its picture. */
export function TextbookTodo({
  item,
  sourceId,
  draft,
  concepts,
  removedKeys,
  pictureChoices,
  onAnswer,
  onRewrite,
  onRemovePictures,
  onChoosePicture,
}: {
  item:
    | { kind: "printed_answer"; q: RemovedQuestion }
    | { kind: "printed_retype"; q: PrintedQuestion }
    | { kind: "picture"; q: PictureQuestion };
  sourceId: string;
  draft?: AnswerDraft;
  concepts: AuthoringConcept[];
  removedKeys: Set<string>;
  pictureChoices: Record<string, string>;
  onAnswer: (d: AnswerDraft) => void;
  onRewrite: () => void;
  onRemovePictures: (keys: string[], remove: boolean) => void;
  onChoosePicture: (key: string, figure: string | null) => void;
}) {
  if (item.kind === "printed_answer")
    return (
      <RemovedCard
        question={item.q}
        concepts={concepts.filter((c) => c.section_key === item.q.section_key)}
        draft={draft ?? draftOf(item.q, undefined)}
        onChange={onAnswer}
      />
    );
  if (item.kind === "printed_retype")
    return (
      <article
        aria-label={item.q.prompt}
        className="rounded-2xl bg-white border border-[#1D6315]/8 p-4 flex flex-col gap-2.5"
      >
        <div className="flex items-center gap-1.5">
          <TextbookTag />
          <span className={`${chip} bg-amber-50 text-amber-800`}>Learners would type it</span>
        </div>
        <p className="text-sm font-bold text-[#1D6315] whitespace-pre-line">{item.q.prompt}</p>
        <div>
          <Button size="sm" variant="outline" leadingIcon={<PenLine size={14} />} onClick={onRewrite}>
            Re-present without typing
          </Button>
        </div>
      </article>
    );
  return (
    <PictureQuestionsPanel
      sourceId={sourceId}
      pictures={[item.q]}
      removed={removedKeys}
      chosen={pictureChoices}
      onRemove={onRemovePictures}
      onChoose={onChoosePicture}
    />
  );
}

/** One settled item, folded to a line; it opens to show the whole thing and what can still be done with it. */
export function SettledRow({
  item,
  tone,
  children,
  actions,
  appOnly = null,
}: {
  item: DoneItem | GoneItem;
  tone: "accepted" | "rejected";
  /** An accepted question the device can't show: marked on the folded line, so it's seen without opening it. */
  appOnly?: "needed" | "optional" | null;
  children?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const { prompt, kind } = rowText(item);
  const accepted = tone === "accepted";
  return (
    <li
      className={`rounded-2xl border bg-white transition-colors ${
        open ? "border-[#1D6315]/15" : accepted ? "border-emerald-100" : "border-[#1D6315]/8"
      }`}
    >
      {/* eslint-disable-next-line no-restricted-syntax -- a folded row that opens its item, not an action. */}
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="group flex w-full items-center gap-3 rounded-2xl px-3.5 py-3 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#287624]"
      >
        <span
          aria-hidden
          className={`grid h-6 w-6 shrink-0 place-items-center rounded-full ${
            accepted ? "bg-emerald-100 text-emerald-700" : "bg-[#1D6315]/6 text-[#1D6315]/45"
          }`}
        >
          {accepted ? <Check size={13} strokeWidth={3} /> : <X size={13} strokeWidth={3} />}
        </span>
        <span
          className={`min-w-0 flex-1 truncate text-[13.5px] font-semibold ${
            accepted ? "text-[#1D6315]" : "text-[#1D6315]/50 line-through decoration-[#1D6315]/25"
          }`}
        >
          {prompt}
        </span>
        {appOnly && (
          <span
            className={`${chip} shrink-0 ${appOnly === "needed" ? "bg-amber-100 text-amber-900" : "bg-[#1D6315]/5 text-[#1D6315]/55"}`}
            title={appOnly === "needed" ? "Needed for the device: open it to fix" : "App only: open it to fix"}
          >
            <Smartphone size={11} aria-hidden /> {appOnly === "needed" ? "Device fix" : "App only"}
          </span>
        )}
        <span className="hidden shrink-0 text-[11px] font-bold text-[#1D6315]/40 sm:inline">{kind}</span>
        <ChevronRight
          size={15}
          aria-hidden
          className={`shrink-0 text-[#1D6315]/30 transition-transform group-hover:text-[#1D6315]/60 ${open ? "rotate-90" : ""}`}
        />
      </button>
      {open && (
        <div className="flex flex-col gap-3 border-t border-[#1D6315]/6 px-4 pb-4 pt-3">
          {children}
          {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
        </div>
      )}
    </li>
  );
}

function rowText(item: DoneItem | GoneItem): { prompt: string; kind: string } {
  switch (item.kind) {
    case "zoovi":
      return { prompt: item.q.question.body.prompt, kind: KIND_LABEL[item.q.question.body.answer_kind] };
    case "own":
      return { prompt: item.q.prompt, kind: item.q.replaces ? "Your rewrite" : "Written by you" };
    case "printed_answer":
      return { prompt: item.q.prompt, kind: "Your answer" };
    case "printed_kept":
      return { prompt: item.q.prompt, kind: item.edited ? "Textbook · rewritten" : "From the textbook" };
    case "picture":
      return { prompt: item.q.prompt, kind: "Textbook picture" };
  }
}

/** The small print for an accepted textbook answer. */
export function AnswerNote({ reason }: { reason: string }) {
  return <p className="text-[11px] text-[#1D6315]/50">{removedReason(reason)}</p>;
}
