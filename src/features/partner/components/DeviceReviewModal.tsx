"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Images,
  ListChecks,
  Loader2,
  Scissors,
  Smartphone,
  Type,
} from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { asError } from "@/utils/errors";
import { sourcesService } from "../services/sourcesService";
import { refusalText } from "./DeviceFit";
import { DevicePicturesPanel } from "./DevicePicturesPanel";
import { DeviceQuestionsPanel } from "./DeviceQuestionsPanel";
import type { Subject } from "../store/usePartnerStore";
import type {
  DevicePictureTally,
  DeviceQuestionTally,
  DeviceReview,
} from "../types/sources";

/**
 * The device review of one chapter (backend `GET /v1/sources/{id}/device-review`): how many of its questions and pictures the
 * touch device can show, why the rest cannot, and step by step whether learners can finish there; then the questions and
 * pictures to fix, with the bank's and the visual review's own actions (`DeviceQuestionsPanel`, `DevicePicturesPanel`). The
 * backend decides every number; this file only words it.
 */

interface DeviceReviewModalProps {
  /** The chapter to review; null keeps the popup closed. */
  subject: Subject | null;
  onClose: () => void;
  /** Opens the chapter's visual review (re-crops and redraws). */
  onOpenVisuals?: (subject: Subject) => void;
}

type Tab = "overview" | "questions" | "pictures";
const TABS: { id: Tab; label: string }[] = [
  { id: "overview", label: "Overview" },
  { id: "questions", label: "Questions to fix" },
  { id: "pictures", label: "Pictures" },
];

const card = "rounded-2xl border border-[#1D6315]/10 bg-white p-4";
const label =
  "text-[10.5px] font-black uppercase tracking-widest text-[#1D6315]/55";

const PICTURE_PROBLEM: Record<string, string> = {
  text_too_small: "its text is too small on the device",
  code_unavailable: "its drawing could not be found",
  image_unavailable: "its image could not be found",
  render: "it could not be drawn for the device",
};

function percent(part: number, whole: number): string {
  return whole ? `${Math.round((part / whole) * 100)}%` : "–";
}

export function DeviceReviewModal({
  subject,
  onClose,
  onOpenVisuals,
}: DeviceReviewModalProps) {
  return (
    <Modal
      open={!!subject}
      onClose={onClose}
      size="full"
      title={subject ? `Device review for ${subject.title}` : "Device review"}
      panelStyle={{ maxWidth: "min(1080px, 100%)", background: "#F7F4EA" }}
    >
      {/* Keyed so each chapter starts from an empty, loading state. */}
      {subject && (
        <ReviewBody
          key={subject.source_id}
          subject={subject}
          onOpenVisuals={
            onOpenVisuals
              ? () => {
                  onClose();
                  onOpenVisuals(subject);
                }
              : undefined
          }
        />
      )}
    </Modal>
  );
}

function ReviewBody({
  subject,
  onOpenVisuals,
}: {
  subject: Subject;
  onOpenVisuals?: () => void;
}) {
  const [reviews, setReviews] = useState<DeviceReview[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("overview");
  const [round, setRound] = useState(0);
  const reload = useCallback(() => setRound((n) => n + 1), []);

  useEffect(() => {
    let gone = false;
    sourcesService
      .deviceReview(subject.source_id)
      .then((r) => !gone && setReviews(r))
      .catch(
        (e) =>
          !gone &&
          setError(
            asError(e).message ?? "The device review could not be loaded.",
          ),
      );
    return () => {
      gone = true;
    };
  }, [subject.source_id, round]);

  if (error)
    return (
      <p role="alert" className="p-6 text-sm text-red-700">
        {error}
      </p>
    );
  if (!reviews)
    return (
      <p className="flex items-center gap-2 p-6 text-sm text-[#1D6315]/60">
        <Loader2 size={16} className="animate-spin" aria-hidden /> Counting what
        the device can show…
      </p>
    );
  if (reviews.length === 0)
    return (
      <p className="p-6 text-sm text-[#1D6315]/60">No device to review for.</p>
    );
  const first = reviews[0];
  const count = (t: Tab) =>
    t === "questions"
      ? first.questions.total - first.questions.compatible
      : t === "pictures"
        ? first.pictures.total - first.pictures.ready
        : null;
  return (
    <div className="space-y-5 p-4 sm:p-6">
      <div
        role="tablist"
        aria-label="Device review"
        className="flex w-full flex-wrap gap-1 rounded-2xl border border-[#1D6315]/5 bg-white p-1 sm:w-auto sm:self-start"
      >
        {TABS.map((t) => {
          const active = t.id === tab;
          const n = count(t.id);
          return (
            // eslint-disable-next-line no-restricted-syntax -- a tab, styled like the visual review's tabs, not a Button
            <button
              key={t.id}
              id={`device-tab-${t.id}`}
              type="button"
              role="tab"
              aria-selected={active}
              aria-controls="device-tabpanel"
              onClick={() => setTab(t.id)}
              className={`whitespace-nowrap rounded-xl px-3.5 py-1.5 text-[11px] font-black uppercase tracking-widest transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#287624] ${
                active
                  ? "bg-[#287624] text-white"
                  : "text-[#1D6315]/65 hover:bg-[#287624]/5 hover:text-[#1D6315]"
              }`}
            >
              {t.label}
              {n ? ` · ${n}` : ""}
            </button>
          );
        })}
      </div>
      <div
        id="device-tabpanel"
        role="tabpanel"
        aria-labelledby={`device-tab-${tab}`}
      >
        {tab === "overview" &&
          reviews.map((r) => <ProfileReview key={r.profile} review={r} />)}
        {tab === "questions" && (
          <DeviceQuestionsPanel
            sourceId={subject.source_id}
            onChanged={reload}
          />
        )}
        {tab === "pictures" && (
          <DevicePicturesPanel
            pictures={first.pictures}
            onChanged={reload}
            onOpenVisuals={onOpenVisuals}
          />
        )}
      </div>
    </div>
  );
}

function ProfileReview({ review }: { review: DeviceReview }) {
  const q = review.questions;
  const stepsReady = review.steps.filter((s) => s.ready).length;
  return (
    <section aria-label={`Device ${review.profile}`} className="space-y-4">
      <header className="flex flex-wrap items-center gap-2">
        <Smartphone size={16} className="text-[#287624]" aria-hidden />
        <h3 className="text-sm font-black text-[#1D6315]">{review.profile}</h3>
        {review.ready !== null && (
          <span
            className={`rounded-full px-2 py-0.5 text-[10.5px] font-black ${review.ready ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-800"}`}
          >
            {review.ready
              ? "Learners can finish every step on the device"
              : `${stepsReady} of ${review.steps.length} steps ready on the device`}
          </span>
        )}
      </header>

      <div className="grid gap-3 sm:grid-cols-3">
        <Stat
          icon={ListChecks}
          title="Questions the device can show"
          value={`${q.compatible} of ${q.total}`}
          note={`${percent(q.compatible, q.total)} · accepted: ${q.accepted_compatible} of ${q.accepted}`}
        />
        <Stat
          icon={Type}
          title="Shown thanks to symbol rewriting"
          value={String(q.rewritten)}
          note="Symbols such as × or ½ written in plain characters on the card"
        />
        <Stat
          icon={Scissors}
          title="Too long, could be shortened"
          value={String(q.length_only)}
          note="Refused only for their length"
        />
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <Refusals tally={q} />
        <Pictures pictures={review.pictures} />
      </div>

      <Steps review={review} />
    </section>
  );
}

function Stat({
  icon: Icon,
  title,
  value,
  note,
}: {
  icon: React.ElementType;
  title: string;
  value: string;
  note: string;
}) {
  return (
    <div className={card}>
      <p className={`${label} flex items-center gap-1.5`}>
        <Icon size={12} aria-hidden /> {title}
      </p>
      <p className="mt-1 text-2xl font-black tabular-nums text-[#1D6315]">
        {value}
      </p>
      <p className="mt-0.5 text-[11.5px] text-[#1D6315]/55">{note}</p>
    </div>
  );
}

function Refusals({ tally }: { tally: DeviceQuestionTally }) {
  const rows = Object.entries(tally.refusals).sort((a, b) => b[1] - a[1]);
  return (
    <div className={card}>
      <p className={label}>Why the rest stay in the app</p>
      {rows.length === 0 ? (
        <p className="mt-2 flex items-center gap-1.5 text-xs text-emerald-700">
          <CheckCircle2 size={13} aria-hidden /> Every question fits the device.
        </p>
      ) : (
        <ul className="mt-2 space-y-1">
          {rows.map(([code, n]) => (
            <li
              key={code}
              className="flex justify-between gap-3 text-xs text-[#1D6315]/75"
            >
              <span>{refusalText(code)}</span>
              <span className="font-black tabular-nums">{n}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Pictures({ pictures }: { pictures: DevicePictureTally }) {
  const problems = Object.entries(pictures.problems);
  return (
    <div className={card}>
      <p className={`${label} flex items-center gap-1.5`}>
        <Images size={12} aria-hidden /> Pictures
      </p>
      {pictures.total === 0 ? (
        <p className="mt-2 text-xs text-[#1D6315]/60">
          No accepted pictures yet.
        </p>
      ) : (
        <ul className="mt-2 space-y-1 text-xs text-[#1D6315]/75">
          <PictureRow label="Ready for the device" n={pictures.ready} />
          <PictureRow label="Still being made" n={pictures.waiting} />
          <PictureRow
            label="Textbook crops not marked readable"
            n={pictures.not_marked}
          />
          <PictureRow label="Could not be made" n={pictures.refused} />
          {problems.map(([code, n]) => (
            <li key={code} className="pl-3 text-[11px] text-[#1D6315]/55">
              {PICTURE_PROBLEM[code] ?? code}: {n}
            </li>
          ))}
          <li className="pt-1 text-[11px] text-[#1D6315]/55">
            {pictures.ready} of {pictures.total} accepted pictures (
            {percent(pictures.ready, pictures.total)})
          </li>
        </ul>
      )}
    </div>
  );
}

function PictureRow({ label: text, n }: { label: string; n: number }) {
  return (
    <li className="flex justify-between gap-3">
      <span>{text}</span>
      <span className="font-black tabular-nums">{n}</span>
    </li>
  );
}

function Steps({ review }: { review: DeviceReview }) {
  if (review.steps.length === 0)
    return (
      <p className="text-xs text-[#1D6315]/60">
        This chapter has no questions yet.
      </p>
    );
  return (
    <div className={card}>
      <p className={label}>Step by step</p>
      <table className="mt-2 w-full text-left text-xs text-[#1D6315]/80">
        <thead>
          <tr className="text-[10.5px] uppercase tracking-wider text-[#1D6315]/50">
            <th className="py-1 font-black">Step</th>
            <th className="py-1 font-black">On the device</th>
            <th className="py-1 text-right font-black">Questions</th>
            <th className="py-1 text-right font-black">Too long</th>
          </tr>
        </thead>
        <tbody>
          {review.steps.map((s) => (
            <tr key={s.section_key} className="border-t border-[#1D6315]/5">
              <td className="py-1.5 pr-2">{s.title}</td>
              <td className="py-1.5 pr-2">
                {s.ready === null ? (
                  "–"
                ) : s.ready ? (
                  <span className="inline-flex items-center gap-1 text-emerald-700">
                    <CheckCircle2 size={12} aria-hidden /> Ready
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-amber-800">
                    <AlertTriangle size={12} aria-hidden /> Not yet
                  </span>
                )}
              </td>
              <td className="py-1.5 text-right tabular-nums">
                {s.questions.compatible} of {s.questions.total}
              </td>
              <td className="py-1.5 text-right tabular-nums">
                {s.questions.length_only}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
