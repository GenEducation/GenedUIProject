"use client";

/**
 * The frame around a step: the top bar (where the chapter stands, and its one finishing action), the step rail (steps grouped by
 * who they wait on), the slim line for problems on GenEd's side, the Activity drawer for background, and the finish screen.
 */
import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Activity,
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronDown,
  Loader2,
  PenLine,
  Rocket,
  Smartphone,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { GenerationStatus } from "../GenerationStatus";
import { GROUP_LABEL, GROUP_ORDER, type ReviewStep, type StepGroup } from "./model";
import type { ReviewModel, SystemIssue } from "./useReviewModel";
import type { BankPackage } from "../../types/sources";

const DOT: Record<StepGroup, string> = {
  needs: "bg-amber-400",
  writing: "bg-violet-400 animate-pulse",
  gened: "bg-[#1D6315]/20",
  done: "bg-emerald-500",
};

export function TopBar({
  title,
  steps,
  model,
  selected,
  onPick,
  onActivity,
  activityCount,
  onClose,
}: {
  title: string;
  steps: ReviewStep[];
  model: ReviewModel;
  selected: string | null;
  onPick: (key: string) => void;
  onActivity: () => void;
  activityCount: number;
  onClose: () => void;
}) {
  const done = steps.filter((s) => s.group === "done").length;
  const needYou = steps.filter((s) => s.group === "needs").length;
  return (
    <header className="flex shrink-0 flex-wrap items-center gap-x-5 gap-y-3 border-b border-[#1D6315]/8 bg-white px-4 py-3.5 lg:flex-nowrap md:px-6 md:py-4">
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <span className="hidden h-10 w-10 shrink-0 place-items-center rounded-2xl bg-[#287624] text-white sm:grid">
          <PenLine size={18} aria-hidden />
        </span>
        <div className="min-w-0">
          <p className="text-[10px] font-black uppercase tracking-[0.16em] text-[#1D6315]/40">Review questions</p>
          <h2 className="truncate text-lg font-black tracking-tight text-[#1D6315]">{title}</h2>
        </div>
      </div>

      {/* On a phone the progress and actions take their own row under the title. */}
      <div className="order-3 flex w-full items-center gap-3 lg:order-none lg:w-auto lg:gap-5">
        {steps.length > 0 && (
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex gap-1" role="group" aria-label={`${done} of ${steps.length} steps done`}>
              {steps.map((s) => (
                // eslint-disable-next-line no-restricted-syntax -- a segment of the progress bar that opens its step.
                <button
                  key={s.key}
                  type="button"
                  aria-label={`Step ${s.index + 1}: ${s.need}`}
                  title={`${s.index + 1}. ${s.name} · ${s.need}`}
                  onClick={() => onPick(s.key)}
                  className={`h-2 w-3 rounded-full sm:w-4 transition-transform hover:scale-y-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#287624] md:w-6 ${DOT[s.group]} ${
                    s.key === selected ? "outline-2 outline-offset-2 outline-[#287624]/50" : ""
                  }`}
                />
              ))}
            </div>
            <p className="whitespace-nowrap text-[12.5px] font-bold text-[#1D6315]/70">
              <span className="tabular-nums text-[#1D6315]">
                {done}
                <span className="sm:hidden">/</span>
                <span className="hidden sm:inline"> of </span>
                {steps.length}
              </span>{" "}
              done
              {needYou > 0 && <span className="hidden text-amber-700 sm:inline"> · {needYou} need you</span>}
            </p>
          </div>
        )}
        <span className="flex-1 lg:hidden" />
        <div className="flex shrink-0 items-center gap-1.5 md:gap-2">
          <SaveState model={model} />
          <Button
            size="sm"
            variant="tertiary"
            leadingIcon={<Activity size={15} />}
            onClick={onActivity}
            aria-label={activityCount ? `Activity, ${activityCount} to look at` : "Activity"}
          >
            <span className="hidden lg:inline">Activity</span>
            {activityCount > 0 && (
              <span className="ml-1 grid h-4 min-w-4 place-items-center rounded-full bg-amber-400 px-1 text-[10px] font-black text-[#1D6315]">
                {activityCount}
              </span>
            )}
          </Button>
          <FinishButton model={model} />
        </div>
      </div>

      <Button iconOnly variant="tertiary" aria-label="Close" onClick={onClose}>
        <X size={18} />
      </Button>
    </header>
  );
}

/** The one finishing action, always in the same place. */
export function FinishButton({ model, large = false }: { model: ReviewModel; large?: boolean }) {
  if (model.approvedNow)
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1.5 text-[12.5px] font-black text-emerald-700">
        <Check size={14} strokeWidth={3} aria-hidden /> Approved
      </span>
    );
  // Textbook work saves as it is typed: closing is just Done, as in the other popups.
  const label = model.hasBank ? "Approve & build" : "Done";
  return (
    <Button
      size={large ? "lg" : "sm"}
      leadingIcon={<Rocket size={large ? 17 : 14} />}
      disabled={!model.canFinish || model.finishing}
      loading={model.finishing}
      title={
        model.canFinish
          ? undefined
          : model.hasBank
            ? model.left === 0 && model.notCovered
              ? "Cover every part first"
              : `${model.left} ${model.left === 1 ? "step isn't" : "steps aren't"} done yet`
            : "Answer a textbook question first"
      }
      onClick={() => void model.finish()}
    >
      {label}
    </Button>
  );
}

function SaveState({ model }: { model: ReviewModel }) {
  if (model.saving || model.dirty)
    return (
      <span role="status" className="hidden items-center gap-1 text-[11.5px] font-bold text-[#1D6315]/45 sm:inline-flex">
        <Loader2 size={12} className="animate-spin" aria-hidden /> Saving…
      </span>
    );
  if (!model.savedAt) return null;
  return (
    <span role="status" className="hidden items-center gap-1 text-[11.5px] font-bold text-emerald-700 sm:inline-flex">
      <CheckCircle2 size={12} aria-hidden /> Saved
    </span>
  );
}

const ISSUE_TEXT = (i: SystemIssue): { title: string; body: string } => {
  switch (i.kind) {
    case "stuck":
      return {
        title: "Question writing hasn't started",
        body: `It has waited ${i.minutes} min and no Zoovi writer has picked it up. It may be switched off on this server. This page updates by itself when it starts.`,
      };
    case "failed":
      return {
        title: i.run.state === "stopped" ? "Zoovi stopped writing questions" : "Zoovi couldn't write questions",
        body: `${i.run.detail ? `${i.run.detail}. ` : ""}Once GenEd fixes it, ask Zoovi again from a step.`,
      };
    case "no_plan":
      return {
        title: i.whole
          ? "Zoovi has no question plan for this chapter"
          : `Zoovi has no question plan for ${i.steps} ${i.steps === 1 ? "step" : "steps"}`,
        body: "Accepted questions are kept, but those steps can't be finished until Zoovi plans what they should check.",
      };
  }
};

/** Problems on GenEd's side: one quiet line, never a card in the way of the work. */
export function SystemLine({ issues, onDetails }: { issues: SystemIssue[]; onDetails: () => void }) {
  if (!issues.length) return null;
  const { title } = ISSUE_TEXT(issues[0]);
  return (
    <div
      role="status"
      className="flex shrink-0 items-center gap-2.5 border-b border-amber-200/70 bg-amber-50 px-5 py-2 text-[12.5px] text-amber-900 md:px-6"
    >
      <AlertTriangle size={14} className="shrink-0" aria-hidden />
      <span className="min-w-0 flex-1 truncate">
        <span className="font-black">{title}</span>
        <span className="text-amber-900/70"> · on GenEd&rsquo;s side, not yours</span>
        {issues.length > 1 && <span className="text-amber-900/70"> · {issues.length - 1} more</span>}
      </span>
      <Button size="sm" variant="tertiary" onClick={onDetails}>
        Details
      </Button>
    </div>
  );
}

/** Everything that is background rather than a task: system notes, reading issues and Zoovi's question requests. */
export function ActivityDrawer({
  open,
  onClose,
  issues,
  pkg,
  onShow,
}: {
  open: boolean;
  onClose: () => void;
  issues: SystemIssue[];
  pkg: BankPackage | null;
  onShow: (key: string) => void;
}) {
  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            key="scrim"
            aria-hidden
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 z-20 bg-[#1D6315]/10"
          />
          <motion.aside
            key="drawer"
            aria-label="Activity"
            initial={{ x: 40, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: 40, opacity: 0 }}
            transition={{ duration: 0.22, ease: [0.2, 0.7, 0.2, 1] }}
            className="absolute inset-y-0 right-0 z-30 flex w-full max-w-[400px] flex-col bg-white shadow-[-20px_0_60px_-20px_rgba(29,99,21,0.35)]"
          >
            <div className="flex items-center gap-2 border-b border-[#1D6315]/8 px-5 py-4">
              <Activity size={16} className="text-[#287624]" aria-hidden />
              <h3 className="flex-1 text-[15px] font-black text-[#1D6315]">Activity</h3>
              <Button iconOnly size="sm" variant="tertiary" aria-label="Close activity" onClick={onClose}>
                <X size={16} />
              </Button>
            </div>
            <div className="flex flex-1 flex-col gap-5 overflow-y-auto px-5 py-4 text-[13px]">
              {issues.length > 0 && (
                <Section title="On GenEd's side">
                  {issues.map((i, n) => {
                    const t = ISSUE_TEXT(i);
                    return (
                      <div key={n} className="rounded-2xl bg-amber-50 px-3.5 py-3 text-amber-900">
                        <p className="font-black">{t.title}</p>
                        <p className="mt-0.5 text-amber-900/75">{t.body}</p>
                      </div>
                    );
                  })}
                </Section>
              )}
              {pkg && pkg.findings.length > 0 && (
                <Section title="How the chapter was read">
                  {pkg.findings.map((f) => (
                    <div key={f.concept_key} className="rounded-2xl bg-[#F7F4EA] px-3.5 py-3 text-[#1D6315]/80">
                      <p>{f.issue}</p>
                      <p className="mt-0.5 text-[12px] text-[#1D6315]/55">
                        {f.resolution === "corrected"
                          ? `Zoovi used a corrected description${f.proposed_definition ? `: ${f.proposed_definition}` : "."}`
                          : "On hold: no questions were written for it."}
                      </p>
                    </div>
                  ))}
                </Section>
              )}
              {pkg && pkg.runs.length > 0 && (
                <Section title="Question requests">
                  <GenerationStatus
                    runs={pkg.runs}
                    titles={Object.fromEntries(pkg.nodes.map((n) => [n.section_key, n.title]))}
                    waiting={pkg.nodes
                      .map((n) => n.section_key)
                      .filter((k) => pkg.questions.some((q) => q.section_key === k && q.state === "draft"))}
                    onShow={(k) => {
                      onClose();
                      onShow(k);
                    }}
                  />
                </Section>
              )}
              {!issues.length && !pkg?.findings.length && !pkg?.runs.length && (
                <p className="text-[#1D6315]/50">Nothing here yet.</p>
              )}
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <h4 className="text-[10.5px] font-black uppercase tracking-[0.14em] text-[#1D6315]/45">{title}</h4>
      {children}
    </section>
  );
}

/** The steps, grouped by who they wait on: the partner, Zoovi, GenEd, or nobody. */
export function StepRail({
  steps,
  selected,
  finishSelected,
  onPick,
  onFinish,
  showFinish,
}: {
  steps: ReviewStep[];
  selected: string | null;
  finishSelected: boolean;
  onPick: (key: string) => void;
  onFinish: () => void;
  showFinish: boolean;
}) {
  const [doneOpen, setDoneOpen] = useState(false);
  const groups = GROUP_ORDER.map((g) => ({ g, items: steps.filter((s) => s.group === g) })).filter(
    (x) => x.items.length,
  );
  const ordered = GROUP_ORDER.flatMap((g) => steps.filter((s) => s.group === g));
  return (
    <nav aria-label="Lesson steps" className="flex flex-col gap-4">
      {/* On a phone: one swipeable strip, the steps that need the partner first. */}
      <ol className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1 lg:hidden">
        {ordered.map((s) => (
          <li key={s.key} className="w-[200px] shrink-0">
            <RailItem step={s} on={s.key === selected && !finishSelected} onPick={onPick} />
          </li>
        ))}
        {showFinish && (
          <li className="shrink-0">
            {/* eslint-disable-next-line no-restricted-syntax -- the strip's last entry, opening the finish screen. */}
            <button
              type="button"
              aria-current={finishSelected ? "step" : undefined}
              onClick={onFinish}
              className={`flex h-full items-center gap-2 rounded-xl border border-dashed px-3 text-[13px] font-black ${
                finishSelected ? "border-[#287624] bg-white text-[#1D6315]" : "border-[#1D6315]/15 text-[#1D6315]/60"
              }`}
            >
              <Rocket size={15} aria-hidden /> Finish
            </button>
          </li>
        )}
      </ol>
      <div className="hidden flex-col gap-4 lg:flex">
      {groups.map(({ g, items }) => {
        const folded = g === "done" && !doneOpen && !items.some((s) => s.key === selected);
        return (
          <div key={g} role="group" aria-label={GROUP_LABEL[g]} className="flex flex-col gap-1">
            {/* eslint-disable-next-line no-restricted-syntax -- a group heading that folds the finished steps. */}
            <button
              type="button"
              disabled={g !== "done"}
              aria-expanded={g === "done" ? !folded : undefined}
              onClick={() => setDoneOpen((o) => !o)}
              className="flex items-center gap-2 px-2 text-left text-[10.5px] font-black uppercase tracking-[0.14em] text-[#1D6315]/45 disabled:cursor-default"
            >
              <span aria-hidden className={`h-1.5 w-1.5 rounded-full ${DOT[g]}`} />
              {GROUP_LABEL[g]} · {items.length}
              {g === "done" && (
                <ChevronDown size={12} aria-hidden className={`ml-auto transition-transform ${folded ? "-rotate-90" : ""}`} />
              )}
            </button>
            {!folded && (
              <ol className="flex flex-col gap-0.5">
                {items.map((s) => (
                  <motion.li key={s.key} layout transition={{ duration: 0.25 }}>
                    <RailItem step={s} on={s.key === selected && !finishSelected} onPick={onPick} />
                  </motion.li>
                ))}
              </ol>
            )}
          </div>
        );
      })}
      {showFinish && (
        // eslint-disable-next-line no-restricted-syntax -- the rail's last entry, opening the finish screen.
        <button
          type="button"
          aria-current={finishSelected ? "step" : undefined}
          onClick={onFinish}
          className={`flex items-center gap-2.5 rounded-xl border border-dashed px-2.5 py-2.5 text-left text-[13px] font-black transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#287624] ${
            finishSelected ? "border-[#287624] bg-white text-[#1D6315]" : "border-[#1D6315]/15 text-[#1D6315]/60 hover:bg-white/70"
          }`}
        >
          <Rocket size={15} aria-hidden /> Finish
        </button>
      )}
      </div>
    </nav>
  );
}

function RailItem({ step, on, onPick }: { step: ReviewStep; on: boolean; onPick: (key: string) => void }) {
  const locked = step.group === "writing" && !on;
  const fresh = step.todo.filter((t) => t.kind === "zoovi" && t.fresh).length;
  return (
    // eslint-disable-next-line no-restricted-syntax -- a step in the rail, opening it beside.
    <button
      type="button"
      aria-current={on ? "step" : undefined}
      disabled={locked}
      title={locked ? `${step.name}: Zoovi is still writing this step` : step.title}
      onClick={() => onPick(step.key)}
      className={`flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#287624] disabled:cursor-not-allowed ${
        on ? "bg-white shadow-[0_1px_2px_rgba(29,99,21,0.08),0_0_0_1px_rgba(40,118,36,0.22)]" : "hover:bg-white/60"
      }`}
    >
      <span
        aria-hidden
        className={`grid h-6 w-6 shrink-0 place-items-center rounded-full text-[10.5px] font-black tabular-nums ${
          step.group === "done"
            ? "bg-emerald-600 text-white"
            : step.group === "writing"
              ? "bg-violet-100 text-violet-700"
              : step.group === "gened"
                ? "bg-[#1D6315]/8 text-[#1D6315]/45"
                : on
                  ? "bg-[#287624] text-white"
                  : "bg-white text-[#1D6315]/70 ring-2 ring-inset ring-amber-300"
        }`}
      >
        {step.group === "done" ? (
          <Check size={13} strokeWidth={3} />
        ) : step.group === "writing" ? (
          <Loader2 size={12} className="animate-spin" />
        ) : (
          step.index + 1
        )}
      </span>
      <span className="min-w-0 flex-1">
        <span
          className={`block truncate text-[13px] leading-tight ${
            on ? "font-black text-[#1D6315]" : step.group === "done" || step.group === "gened" ? "font-semibold text-[#1D6315]/55" : "font-bold text-[#1D6315]/85"
          }`}
        >
          {step.name}
        </span>
        <span
          className={`block truncate text-[11px] ${
            step.group === "needs" ? "text-amber-800" : step.group === "writing" ? "text-violet-700/80" : "text-[#1D6315]/45"
          }`}
        >
          {step.need}
        </span>
      </span>
      {(step.deviceFixes > 0 || step.deviceShort > 0) && (
        <span
          className="flex shrink-0 items-center gap-0.5 rounded-full bg-amber-100 px-1.5 py-px text-[10px] font-black text-amber-900"
          title={
            step.deviceFixes > 0
              ? `${step.deviceFixes} ${step.deviceFixes === 1 ? "question needs" : "questions need"} a fix for the Zoovi device`
              : `${step.deviceShort} ${step.deviceShort === 1 ? "concept needs" : "concepts need"} more accepted questions for the Zoovi device`
          }
        >
          <Smartphone size={10} aria-hidden />
          {step.deviceFixes || step.deviceShort}
        </span>
      )}
      {fresh > 0 && (
        <span className="shrink-0 rounded-full bg-violet-600 px-1.5 py-px text-[10px] font-black text-white">
          {fresh} new
        </span>
      )}
    </button>
  );
}

/** Every step is done: what will be built, and the one button that builds it. */
export function ReadyToApprove({ model, steps }: { model: ReviewModel; steps: ReviewStep[] }) {
  const accepted = steps.reduce((n, s) => n + s.accepted.filter((a) => a.kind === "zoovi").length, 0);
  const t = model.textbookCounts;
  const textbook = t.answers + t.added + t.pictures;
  return (
    <section aria-label="Finish" className="mx-auto flex max-w-lg flex-col items-center gap-4 py-10 text-center">
      <motion.span
        initial={{ scale: 0.6, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: "spring", stiffness: 260, damping: 18 }}
        className="grid h-16 w-16 place-items-center rounded-full bg-emerald-600 text-white shadow-[0_12px_30px_-10px_rgba(5,150,105,0.6)]"
      >
        {model.approvedNow ? <Check size={30} strokeWidth={3} aria-hidden /> : <Rocket size={28} aria-hidden />}
      </motion.span>
      <h2 className="text-2xl font-black tracking-tight text-[#1D6315]">
        {model.approvedNow ? "Approved" : model.hasBank ? `All ${steps.length} steps are done` : "Your answers are saved"}
      </h2>
      <p className="text-[13.5px] text-[#1D6315]/65">
        {[
          model.hasBank && `${accepted} ${accepted === 1 ? "question" : "questions"} accepted`,
          textbook > 0 && `${textbook} textbook ${textbook === 1 ? "decision" : "decisions"}`,
        ]
          .filter(Boolean)
          .join(" · ")}
        {!model.hasBank && " · GenEd carries on by itself."}
      </p>
      {model.hasBank && (
        <ul aria-label="Steps" className="my-1 flex w-full flex-col divide-y divide-[#1D6315]/6 rounded-2xl bg-white text-left">
          {steps.map((s) => (
            <li key={s.key} className="flex items-center gap-3 px-4 py-2.5">
              <span aria-hidden className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-emerald-600 text-white">
                <Check size={11} strokeWidth={3} />
              </span>
              <span className="min-w-0 flex-1 truncate text-[13px] font-bold text-[#1D6315]">{s.name}</span>
              <span className="shrink-0 text-[11.5px] tabular-nums text-[#1D6315]/50">
                {s.accepted.length} accepted
              </span>
            </li>
          ))}
        </ul>
      )}
      {model.approvedNow ? (
        <p className="text-[13px] text-[#1D6315]/60">
          The chapter is being built with these questions. Review and publish it from its row.
        </p>
      ) : (
        <>
          {model.shortParts.length > 0 && (
            <ul
              aria-label="Parts still short"
              className="w-full rounded-xl bg-amber-50 px-3 py-2 text-left text-[12.5px] text-amber-900"
            >
              {model.shortParts.map((part) => (
                <li key={part.section_key}>
                  {part.title}: still short,{" "}
                  {part.short.length === 1 ? "1 objective needs" : `${part.short.length} objectives need`} more accepted
                  questions.
                </li>
              ))}
            </ul>
          )}
          {model.approvalVoided && (
            <p className="rounded-xl bg-amber-50 px-3 py-2 text-[12.5px] font-bold text-amber-900">
              You changed questions after your last approval, so approve again.
            </p>
          )}
          <FinishButton model={model} large />
          <p className="text-[12px] text-[#1D6315]/45">Nothing reaches students until you publish.</p>
        </>
      )}
    </section>
  );
}
