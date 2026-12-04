"use client";

import { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  Check,
  Loader2,
  PenLine,
  PlusCircle,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Select } from "@/components/ui/Select";
import { asError } from "@/utils/errors";
import { sourcesService } from "../services/sourcesService";
import { REASONS } from "./AssessmentBankPanel";
import { DEVICE_PROFILE, refusalText } from "./DeviceFit";
import { DeviceQuestionEditor, limitsFor } from "./DeviceQuestionEditor";
import type {
  BankPackage,
  BankQuestion,
  DeviceLimits,
  RejectionReason,
} from "../types/sources";

/**
 * The device review's questions: each one the device refuses, grouped by step, with the fixes the bank review already has
 * (edit its text, with a suggested shorter version for a length refusal; reject it; ask for more questions for the step), and
 * the drafts that already fit, to accept. Every action is the bank's own route; the backend decides what fits.
 */

const chip =
  "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-black";

function reasonText(
  q: BankQuestion,
  code: string | null,
  limits?: DeviceLimits,
): string {
  const { stem, entry } = limitsFor(q, limits);
  if (code === "stem_too_long" && stem)
    return `the question text is over ${stem} characters (${q.question.body.prompt.length} now)`;
  if (code === "entry_too_long" && entry)
    return `a choice or entry is over ${entry} characters`;
  return refusalText(code, limits);
}

export function DeviceQuestionsPanel({
  sourceId,
  onChanged,
}: {
  sourceId: string;
  /** Something changed in the bank: the review's counts are read again. */
  onChanged: () => void;
}) {
  const [pkg, setPkg] = useState<BankPackage | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);

  useEffect(() => {
    let gone = false;
    sourcesService
      .bank(sourceId)
      .then((p) => !gone && setPkg(p))
      .catch(
        (e) =>
          !gone &&
          setError(asError(e).message || "The questions could not be loaded."),
      );
    return () => {
      gone = true;
    };
  }, [sourceId]);

  const act = useCallback(
    async (key: string, run: () => Promise<BankPackage>, done?: string) => {
      setBusy(key);
      setError(null);
      setNotice(null);
      try {
        setPkg(await run());
        if (done) setNotice(done);
        onChanged();
      } catch (e) {
        setError(
          asError(e).message || "That did not work. Reload and try again.",
        );
      } finally {
        setBusy(null);
      }
    },
    [onChanged],
  );

  if (!pkg)
    return error ? (
      <p role="alert" className="p-4 text-sm text-red-700">
        {error}
      </p>
    ) : (
      <p className="flex items-center gap-2 p-4 text-sm text-[#1D6315]/60">
        <Loader2 size={16} className="animate-spin" aria-hidden /> Loading the
        chapter&rsquo;s questions…
      </p>
    );

  const live = pkg.questions.filter(
    (q) => q.state !== "rejected" && q.question.body.answer_kind !== "activity",
  );
  const fit = (q: BankQuestion) => q.device?.[DEVICE_PROFILE];
  const refused = live.filter((q) => fit(q) && !fit(q)!.eligible);
  const fittingDrafts = live.filter(
    (q) => fit(q)?.eligible && q.state === "draft",
  );
  const titles = new Map(pkg.nodes.map((n) => [n.section_key, n.title]));
  const steps = [...new Set(refused.map((q) => q.section_key))];

  return (
    <div className="flex flex-col gap-4">
      {notice && (
        <p className="rounded-xl bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
          {notice}
        </p>
      )}
      {error && (
        <p
          role="alert"
          className="rounded-xl bg-red-50 px-3 py-2 text-xs text-red-700"
        >
          {error}
        </p>
      )}

      {fittingDrafts.length > 0 && (
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-emerald-200 bg-white p-4">
          <CheckCircle2 size={16} className="text-emerald-700" aria-hidden />
          <p className="flex-1 text-sm text-[#1D6315]">
            {fittingDrafts.length} draft question
            {fittingDrafts.length === 1 ? "" : "s"} already fit the device and
            wait for your accept.
          </p>
          <Button
            size="sm"
            leadingIcon={<Check size={14} />}
            loading={busy === "accept-all"}
            disabled={busy !== null}
            onClick={() =>
              act(
                "accept-all",
                () =>
                  sourcesService.acceptQuestions(
                    sourceId,
                    fittingDrafts.map((q) => ({
                      question_id: q.question_id,
                      version: q.version,
                    })),
                  ),
                "Accepted. Questions an independent check doubts were left for you to look at in Questions.",
              )
            }
          >
            Accept all that fit
          </Button>
        </div>
      )}

      {refused.length === 0 ? (
        <p className="flex items-center gap-1.5 rounded-2xl bg-white p-4 text-sm text-emerald-700">
          <CheckCircle2 size={15} aria-hidden /> Every question in the chapter
          fits the device.
        </p>
      ) : (
        steps.map((key) => (
          <section
            key={key}
            aria-label={titles.get(key) ?? key}
            className="flex flex-col gap-2.5"
          >
            <header className="flex flex-wrap items-center gap-2">
              <h4 className="flex-1 text-sm font-black text-[#1D6315]">
                {titles.get(key) ?? key}
              </h4>
              <Button
                size="sm"
                variant="outline"
                leadingIcon={<PlusCircle size={14} />}
                loading={busy === `more:${key}`}
                disabled={busy !== null}
                onClick={() =>
                  act(
                    `more:${key}`,
                    () => sourcesService.refillPart(sourceId, key),
                    "Zoovi is preparing more questions for this step. Too-long ones are shortened for the device on the way.",
                  )
                }
              >
                Ask for more device questions
              </Button>
            </header>
            {refused
              .filter((q) => q.section_key === key)
              .map((q) =>
                editing === q.question_id ? (
                  <DeviceQuestionEditor
                    key={q.question_id}
                    sourceId={sourceId}
                    q={q}
                    limits={pkg.device_limits}
                    refusal={fit(q)!.refusal}
                    onSaved={(p) => {
                      setPkg(p);
                      setEditing(null);
                      setNotice(
                        "Saved as a draft. Accept it when it reads right.",
                      );
                      onChanged();
                    }}
                    onCancel={() => setEditing(null)}
                  />
                ) : (
                  <RefusedRow
                    key={q.question_id}
                    q={q}
                    reason={reasonText(q, fit(q)!.refusal, pkg.device_limits)}
                    busy={busy === q.question_id}
                    disabled={busy !== null}
                    onEdit={() => setEditing(q.question_id)}
                    onReject={(reason) =>
                      act(
                        q.question_id,
                        () =>
                          sourcesService.rejectQuestion(
                            sourceId,
                            q.question_id,
                            q.version,
                            reason,
                          ),
                        "Rejected.",
                      )
                    }
                  />
                ),
              )}
          </section>
        ))
      )}
    </div>
  );
}

function RefusedRow({
  q,
  reason,
  busy,
  disabled,
  onEdit,
  onReject,
}: {
  q: BankQuestion;
  reason: string;
  busy: boolean;
  disabled: boolean;
  onEdit: () => void;
  onReject: (reason: RejectionReason) => void;
}) {
  const [rejecting, setRejecting] = useState(false);
  const [why, setWhy] = useState<RejectionReason>("other");
  const body = q.question.body;
  return (
    <article
      aria-label={body.prompt}
      className="flex flex-col gap-2 rounded-2xl border border-[#1D6315]/10 bg-white p-4"
    >
      <div className="flex flex-wrap items-center gap-1.5">
        <span
          className={`${chip} ${q.state === "accepted" ? "bg-emerald-600 text-white" : "bg-[#1D6315]/5 text-[#1D6315]/60"}`}
        >
          {q.state === "accepted" ? "Accepted" : "Draft"}
        </span>
        <span className={`${chip} bg-amber-50 text-amber-800`}>
          Not on the device: {reason}
        </span>
      </div>
      <p className="text-sm font-bold leading-snug text-[#1D6315] whitespace-pre-line">
        {body.prompt}
      </p>
      {body.options && body.options.length > 0 && (
        <ul className="list-disc pl-5 text-xs text-[#1D6315]/70">
          {body.options.map((o, i) => (
            <li key={i}>{o}</li>
          ))}
        </ul>
      )}
      {rejecting ? (
        <div className="flex flex-wrap items-end gap-2 border-t border-[#1D6315]/8 pt-3">
          <div className="min-w-56 flex-1">
            <Select<RejectionReason>
              label="Why reject it?"
              size="sm"
              accentColor="#287624"
              value={why}
              onChange={setWhy}
              options={REASONS}
            />
          </div>
          <Button
            size="sm"
            variant="destructive"
            loading={busy}
            onClick={() => onReject(why)}
          >
            Reject
          </Button>
          <Button
            size="sm"
            variant="tertiary"
            onClick={() => setRejecting(false)}
          >
            Cancel
          </Button>
          <p className="w-full text-[11px] text-[#1D6315]/55">
            Rejecting removes it from the app too. To keep it in the app only,
            leave it as it is.
          </p>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2 border-t border-[#1D6315]/8 pt-3">
          <Button
            size="sm"
            variant="outline"
            leadingIcon={<PenLine size={14} />}
            disabled={disabled}
            onClick={onEdit}
          >
            Fix the text
          </Button>
          <span className="flex-1" />
          <Button
            size="sm"
            variant="tertiary"
            leadingIcon={<X size={14} />}
            disabled={disabled}
            onClick={() => setRejecting(true)}
          >
            Reject
          </Button>
        </div>
      )}
    </article>
  );
}
