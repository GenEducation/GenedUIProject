"use client";

import React from "react";
import { AlertCircle, CheckCircle2, Rocket } from "lucide-react";
import { Button } from "@/components/ui/Button";
import type { Subject } from "../store/usePartnerStore";
import {
  actionCopy,
  GENED_PROBLEM_COPY,
  isEffectivelyWorking,
  PARTNER_STATE_LABELS,
  visibleActions,
  workingLine,
} from "../utils/partnerLifecycle";

const titleClass =
  "flex min-w-0 items-center gap-2 text-[13px] lg:text-[14.5px] font-semibold text-[#1D6315]";
const bodyClass =
  "line-clamp-2 pl-4 text-[11.5px] lg:text-[12.5px] text-[#1D6315]/60";

/**
 * A chapter's one status, from `partner_state` alone: Working (stage and percent), Needs you (one button per action),
 * Ready to publish, Live, or GenEd problem (no button: GenEd is on it). Never shows the legacy run state.
 */
export function PartnerStatus({
  subject,
  busy,
  onAction,
  onDecidePages,
}: {
  subject: Subject;
  busy: boolean;
  /** The partner pressed an action's button. */
  onAction: (code: string) => void;
  /** The partner answered about the left-out pages. */
  onDecidePages: (decision: "confirm" | "include") => void;
}) {
  const working = isEffectivelyWorking(subject);
  const label =
    PARTNER_STATE_LABELS[working ? "working" : subject.partner_state];
  if (working) {
    const { stage, percent } = workingLine(subject);
    return (
      <div
        className="flex w-full min-w-0 flex-col gap-1.5"
        data-partner-state="working"
      >
        <div className="flex min-w-0 items-baseline justify-between gap-3">
          <p role="status" className={titleClass}>
            <span
              aria-hidden
              className="h-2 w-2 shrink-0 rounded-full bg-[#287624] motion-safe:animate-pulse"
            />
            <span className="truncate">
              {label}: {stage}
            </span>
          </p>
          {percent !== null && (
            <p className="shrink-0 text-[11.5px] lg:text-[12.5px] font-semibold tabular-nums text-[#287624]">
              {percent}%
            </p>
          )}
        </div>
        <div
          role="progressbar"
          aria-label={`${subject.title} progress`}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percent ?? undefined}
          aria-valuetext={percent !== null ? `${percent}%` : stage}
          className="h-1.5 lg:h-2 overflow-hidden rounded-full bg-[#1D6315]/10"
        >
          <div
            className={`h-full rounded-full bg-[#287624] transition-[width] duration-[1200ms] ease-out ${percent === null ? "w-1.5 motion-safe:animate-pulse" : ""}`}
            style={percent === null ? undefined : { width: `${percent}%` }}
          />
        </div>
        <p className="text-[11px] lg:text-[12px] text-[#1D6315]/50">
          GenEd is preparing your chapter. You can leave this page.
        </p>
      </div>
    );
  }
  if (subject.partner_state === "gened_problem") {
    return (
      <div
        className="flex min-w-0 flex-col gap-0.5"
        data-partner-state="gened_problem"
      >
        <p role="status" className={titleClass}>
          <AlertCircle
            size={14}
            aria-hidden
            className="shrink-0 text-amber-600"
          />
          <span className="truncate">{label}</span>
        </p>
        <p className={bodyClass}>{GENED_PROBLEM_COPY}</p>
      </div>
    );
  }
  if (subject.partner_state === "live") {
    return (
      <div className="flex min-w-0 flex-col gap-0.5" data-partner-state="live">
        <p className={titleClass}>
          <CheckCircle2
            size={14}
            aria-hidden
            className="shrink-0 text-emerald-600"
          />
          <span className="truncate">{label}</span>
        </p>
        <p className={bodyClass}>Students can open this chapter.</p>
      </div>
    );
  }
  const codes = visibleActions(subject);
  if (subject.partner_state === "ready_to_publish") {
    return (
      <div
        className="flex min-w-0 flex-wrap items-center justify-between gap-2"
        data-partner-state="ready_to_publish"
      >
        <div className="min-w-0">
          <p className={titleClass}>
            <Rocket size={14} aria-hidden className="shrink-0 text-[#287624]" />
            <span className="truncate">{label}</span>
          </p>
          <p className={bodyClass}>
            Nothing reaches students until you publish.
          </p>
        </div>
        <Button
          size="sm"
          pill
          loading={busy}
          onClick={(e) => {
            e.stopPropagation();
            onAction("publish");
          }}
        >
          Publish
        </Button>
      </div>
    );
  }
  // needs_you (with at least one visible action)
  return (
    <ul
      className="flex min-w-0 flex-col gap-1.5"
      aria-label={label}
      data-partner-state="needs_you"
    >
      {codes.map((code, i) => {
        const copy = actionCopy(code);
        const sections =
          code === "approve_questions" && subject.partner_sections.length > 0
            ? ` ${subject.partner_sections.length} part${subject.partner_sections.length === 1 ? "" : "s"} changed.`
            : "";
        return (
          <li
            key={code}
            data-action={code}
            className="flex min-w-0 flex-wrap items-center justify-between gap-2"
          >
            <div className="min-w-0">
              <p className={titleClass}>
                <span
                  aria-hidden
                  className="h-2 w-2 shrink-0 rounded-full bg-amber-500"
                />
                <span className="truncate">
                  {i === 0 ? `${label}: ` : ""}
                  {copy.title}
                </span>
              </p>
              <p className={bodyClass}>
                {copy.body}
                {sections}
              </p>
            </div>
            {code === "confirm_pages" ? (
              <div className="flex gap-2">
                <Button
                  size="sm"
                  pill
                  loading={busy}
                  onClick={(e) => {
                    e.stopPropagation();
                    onDecidePages("confirm");
                  }}
                >
                  Leave them out
                </Button>
                <Button
                  size="sm"
                  pill
                  variant="outline"
                  disabled={busy}
                  onClick={(e) => {
                    e.stopPropagation();
                    onDecidePages("include");
                  }}
                >
                  Include them
                </Button>
              </div>
            ) : (
              <Button
                size="sm"
                pill
                variant={i === 0 ? "primary" : "outline"}
                loading={busy}
                onClick={(e) => {
                  e.stopPropagation();
                  onAction(code);
                }}
              >
                {copy.button}
              </Button>
            )}
          </li>
        );
      })}
    </ul>
  );
}
