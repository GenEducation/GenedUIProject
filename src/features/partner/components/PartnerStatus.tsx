"use client";

import React from "react";
import { PencilLine, Square } from "lucide-react";
import { Button } from "@/components/ui/Button";
import type { Subject } from "../store/usePartnerStore";
import { StateIcon } from "./StateMark";
import { sentCount } from "../utils/lessonReview";
import {
  actionCopy,
  GENED_PROBLEM_COPY,
  isEffectivelyWorking,
  PARTNER_STATE_LABELS,
  visibleActions,
  workingLine,
} from "../utils/partnerLifecycle";

const titleClass =
  "flex min-w-0 items-start gap-2 text-[13px] lg:text-[14.5px] font-semibold leading-snug text-[#1D6315]";
const bodyClass =
  "line-clamp-2 pl-[22px] text-[11.5px] lg:text-[12.5px] leading-snug text-[#1D6315]/60";
/** Every state's icon sits the same way against the first line of its title. */
const mark = "mt-[2px]";

/**
 * A chapter's one status, from `partner_state` alone: Working (stage and percent), Needs you (what is needed), Ready to
 * publish, Live, or GenEd problem (GenEd is on it). Text only: the row's actions sit in their own column, in the same
 * place for every state (see `ChapterPrimaryAction`). Never shows the legacy run state.
 */
export function PartnerStatus({
  subject,
  onAction,
}: {
  subject: Subject;
  /** The partner pressed one of the further actions ("Also: Check outcomes"). */
  onAction: (code: string) => void;
}) {
  const working = isEffectivelyWorking(subject);
  const label = PARTNER_STATE_LABELS[working ? "working" : subject.partner_state];

  if (working) {
    const { stage, percent } = subject.lesson_status && (subject.state === "invalid" || subject.state === "ready")
      ? { stage: "Finishing the lesson", percent: null }
      : workingLine(subject);
    return (
      <div className="flex w-full min-w-0 flex-col gap-1.5" data-partner-state="working">
        <div className="flex min-w-0 items-start justify-between gap-3">
          <p className={titleClass}>
            <StateIcon state="working" className={mark} />
            {/* Wraps rather than cutting the stage off on a narrow row. */}
            <span className="line-clamp-2">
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
      </div>
    );
  }

  if (subject.partner_state === "gened_problem") {
    return (
      <div className="flex min-w-0 flex-col gap-0.5" data-partner-state="gened_problem">
        <p className={titleClass}>
          <StateIcon state="gened_problem" className={mark} />
          <span className="line-clamp-2">{label}</span>
        </p>
        <p className={bodyClass}>
          {subject.lesson_status && sentCount(subject.id) > 0
            ? "Zoovi hasn't managed your changes yet. You can wait, or undo them and go back to the lesson as it was."
            : GENED_PROBLEM_COPY}
        </p>
      </div>
    );
  }

  if (subject.partner_state === "live") {
    return (
      <div className="flex min-w-0 flex-col gap-0.5" data-partner-state="live">
        <p className={titleClass}>
          <StateIcon state="live" className={mark} />
          <span className="line-clamp-2">{label}</span>
        </p>
        <p className={bodyClass}>
          {subject.lesson_status === "published_changes_preparing"
            ? "Zoovi is checking your changes. Students keep this version until you publish."
            : "Students can open this chapter."}
        </p>
      </div>
    );
  }

  if (subject.partner_state === "ready_to_publish") {
    return (
      <div className="flex min-w-0 flex-col gap-0.5" data-partner-state="ready_to_publish">
        <p className={titleClass}>
          <StateIcon state="ready_to_publish" className={mark} />
          <span className="line-clamp-2">{subject.lesson_status ? "Ready for review" : label}</span>
        </p>
        <p className={bodyClass}>Nothing reaches students until you publish.</p>
      </div>
    );
  }

  // needs_you: the first action is the row's button; any others are offered here, as links.
  const [first, ...more] = visibleActions(subject);
  // Stopped by the partner: nothing went wrong and nothing is asked of them, so it reads calmly, with Continue beside it.
  if (first === "resume")
    return (
      <div className="flex min-w-0 flex-col gap-0.5" data-partner-state="needs_you" data-action="resume">
        <p className={titleClass}>
          <StateIcon state="stopped" className={mark} />
          <span className="line-clamp-2">{actionCopy("resume").title}</span>
        </p>
        <p className={bodyClass}>{actionCopy("resume").body}</p>
      </div>
    );
  const copy = actionCopy(first);
  const sections =
    first === "approve_questions" && subject.partner_sections.length > 0
      ? ` ${subject.partner_sections.length} part${subject.partner_sections.length === 1 ? "" : "s"} changed.`
      : "";
  return (
    <div className="flex min-w-0 flex-col gap-0.5" data-partner-state="needs_you" data-action={first}>
      <p className={titleClass}>
        <StateIcon state="needs_you" className={mark} />
        <span className="line-clamp-2">
          {label}: {copy.title}
        </span>
      </p>
      <p className={bodyClass}>
        {copy.body}
        {sections}
      </p>
      {more.length > 0 && (
        <p className="flex flex-wrap items-center gap-x-1 pl-[22px] text-[11.5px] lg:text-[12.5px] text-[#1D6315]/60">
          Also:
          {more.map((code, i) => (
            <React.Fragment key={code}>
              {i > 0 && <span aria-hidden>·</span>}
              <Button
                size="sm"
                variant="tertiary"
                data-action={code}
                className="!h-auto !px-1 !py-0 font-bold text-[#287624] underline decoration-[#287624]/30 underline-offset-2"
                onClick={(e) => {
                  e.stopPropagation();
                  onAction(code);
                }}
              >
                {actionCopy(code).button}
              </Button>
            </React.Fragment>
          ))}
        </p>
      )}
    </div>
  );
}

/**
 * The row's one main button, always in the actions column: Stop while working, the first thing needed, Publish when
 * ready, the correction pencil when live. A GenEd problem has nothing to press.
 */
export function ChapterPrimaryAction({
  subject,
  busy,
  onAction,
  onDecidePages,
  onStop,
  onCorrect,
  fill = false,
}: {
  subject: Subject;
  busy: boolean;
  /** On a phone: the main button takes the row's width, beside its icons. */
  fill?: boolean;
  onAction: (code: string) => void;
  onDecidePages: (decision: "confirm" | "include") => void;
  onStop: () => void;
  onCorrect: () => void;
}) {
  const stop = (e: React.MouseEvent) => e.stopPropagation();
  const grow = fill ? "flex-1" : undefined;
  // Sent changes can leave a lesson that never passes its checks (a step short of questions): the way back is always here.
  const undoChanges = subject.lesson_status && sentCount(subject.id) > 0 ? (
    <Button
      pill
      variant="outline"
      className={grow}
      loading={busy}
      onClick={(e) => {
        stop(e);
        onAction("undo_changes");
      }}
    >
      Undo changes
    </Button>
  ) : null;
  if (isEffectivelyWorking(subject)) {
    // A working chapter with nothing to press except Stop; a needs-you chapter with every action hidden reads as working
    // but has no run of its own to stop.
    if (subject.partner_state !== "working") return null;
    // A lesson being checked after changes has nothing the server can stop: only a queued or running chapter does.
    if (subject.lesson_status && !["queued", "running"].includes(subject.state)) return undoChanges;
    return (
      <Button
        iconOnly
        variant="outline"
        aria-label="Stop"
        title="Stop this chapter (you can continue it later)"
        loading={busy}
        onClick={(e) => {
          stop(e);
          onStop();
        }}
      >
        <Square size={17} />
      </Button>
    );
  }
  if (subject.lesson_status && ["live", "ready_to_publish"].includes(subject.partner_state)) {
    // Changes being checked: nothing to open until they are back.
    if (subject.lesson_status === "published_changes_preparing") return undoChanges;
    const live = subject.partner_state === "live";
    return (
      <Button
        pill
        className={grow}
        variant={live ? "outline" : "primary"}
        onClick={(e) => {
          stop(e);
          onAction("review_lesson");
        }}
      >
        {live ? "Open lesson" : "Review"}
      </Button>
    );
  }
  if (subject.partner_state === "live")
    return (
      <Button
        iconOnly
        variant="outline"
        aria-label="Correct this chapter"
        title="Correct this chapter"
        onClick={(e) => {
          stop(e);
          onCorrect();
        }}
      >
        <PencilLine size={19} />
      </Button>
    );
  if (subject.partner_state === "gened_problem") return undoChanges;
  const code = subject.partner_state === "ready_to_publish" ? "publish" : visibleActions(subject)[0];
  if (code === "confirm_pages")
    return (
      <span className={`flex gap-2 ${fill ? "flex-1" : "flex-wrap"}`}>
        <Button
          pill
          className={grow}
          loading={busy}
          onClick={(e) => {
            stop(e);
            onDecidePages("confirm");
          }}
        >
          Leave them out
        </Button>
        <Button
          pill
          className={grow}
          variant="outline"
          disabled={busy}
          onClick={(e) => {
            stop(e);
            onDecidePages("include");
          }}
        >
          Include them
        </Button>
      </span>
    );
  if (!code) return null;
  return (
    <Button
      pill
      className={grow}
      loading={busy}
      data-action={code}
      onClick={(e) => {
        stop(e);
        onAction(code);
      }}
    >
      {actionCopy(code).button}
    </Button>
  );
}
