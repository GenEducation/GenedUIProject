"use client";

/**
 * The review: steps on the left grouped by who they wait on, the open step on the right, one finishing action at the top.
 * The open step stays put while the partner works in it; when it turns done, that is said, and the next step that needs them
 * opens by itself.
 */
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { ADVANCE_AFTER_MS } from "./constants";
import { AuthoringProblemNotice } from "../AuthoringProblemNotice";
import { ActivityDrawer, ReadyToApprove, StepRail, SystemLine, TopBar } from "./Chrome";
import { DeviceBanner, DeviceFixRun } from "./DeviceFixRun";
import { StepView } from "./StepView";
import { nextNeeding } from "./model";
import { useReviewModel } from "./useReviewModel";

const FINISH = "__finish__";
/** The guided run through the questions that keep the chapter off the device. */
const DEVICE = "__device__";
/** How long the "new questions" word stays up. */
const ARRIVAL_TOAST_MS = 7000;

export function ReviewWorkspace({
  sourceId,
  title,
  onClose,
  onSaved,
  initialStep = null,
}: {
  sourceId: string;
  title: string;
  onClose: () => void;
  onSaved: () => void;
  /** Open on this step (a device gap named in Review & publish); an unknown key falls back as usual. */
  initialStep?: string | null;
}) {
  const model = useReviewModel({ sourceId, onSaved, onFinished: onClose });
  const { steps } = model;
  const [picked, setPicked] = useState<string | null>(initialStep);
  const [activity, setActivity] = useState(false);
  const [justDone, setJustDone] = useState<string | null>(null);

  const allDone = steps.length > 0 && steps.every((s) => s.group === "done");
  const finishable = model.hasBank ? allDone : model.canFinish;
  const fallback =
    steps.find((s) => s.group === "needs")?.key ??
    (finishable || model.approvedNow ? FINISH : (steps.find((s) => s.group !== "writing") ?? steps[0])?.key) ??
    null;
  const selected =
    picked === FINISH || picked === DEVICE || (picked && steps.some((s) => s.key === picked)) ? picked : fallback;
  const step = steps.find((s) => s.key === selected) ?? null;

  // Pin what is first shown, so a decision never swaps the step under the partner's cursor.
  useEffect(() => {
    // Functional: a click that lands before this effect runs (Fix them, a step) must win over the first step shown.
    // eslint-disable-next-line react-hooks/set-state-in-effect -- pin the first step shown, once the steps arrive
    if (picked === null && model.loaded && fallback) setPicked((p) => p ?? fallback);
  }, [picked, model.loaded, fallback]);

  // The open step just turned done: say so, then open the next step that needs the partner (or the finish screen).
  const last = useRef<{ key: string; done: boolean } | null>(null);
  const advanceTo = useRef<string | null>(null);
  useEffect(() => {
    // Only a step with Zoovi's questions moves on by itself: a textbook answer counts from its first keystroke, and the
    // partner must not be carried away mid-word.
    if (!step?.node) return;
    const done = step.group === "done";
    const before = last.current;
    last.current = { key: step.key, done };
    if (!before || before.key !== step.key || before.done || !done) return;
    const next = nextNeeding(steps, step.key);
    advanceTo.current = next?.key ?? (finishable ? FINISH : null);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the step turned done in a server answer: announce it once
    setJustDone(step.key);
  }, [step, steps, finishable]);
  useEffect(() => {
    if (!justDone) return;
    const t = setTimeout(() => {
      setJustDone(null);
      const target = advanceTo.current;
      if (target) setPicked((p) => (p === justDone ? target : p));
    }, ADVANCE_AFTER_MS);
    return () => clearTimeout(t);
  }, [justDone]);

  useEffect(() => {
    if (!model.arrived) return;
    const t = setTimeout(model.clearArrived, ARRIVAL_TOAST_MS);
    return () => clearTimeout(t);
  }, [model.arrived, model.clearArrived]);

  const pick = (key: string) => {
    setPicked(key);
    setJustDone(null);
  };
  const activityCount = model.issues.length + (model.pkg?.findings.length ?? 0);
  // New questions are worth a notice only while they wait in a step that isn't open: the step itself badges them.
  const arrivedWaiting = (model.arrived?.sectionKeys ?? []).filter(
    (k) => k !== selected && steps.find((s) => s.key === k)?.todo.some((t) => t.kind === "zoovi" && t.fresh),
  );

  return (
    <div className="relative flex h-full min-h-0 flex-col bg-[#F7F4EA]">
      <TopBar
        title={title}
        steps={steps}
        model={model}
        selected={selected}
        onPick={pick}
        onActivity={() => setActivity(true)}
        activityCount={activityCount}
        onClose={onClose}
      />
      <SystemLine issues={model.issues} onDetails={() => setActivity(true)} />
      {selected !== DEVICE && model.loaded && <DeviceBanner model={model} onFix={() => pick(DEVICE)} />}
      {model.authoringProblem && (
        <div className="px-4 pt-3 sm:px-6">
          <AuthoringProblemNotice />
        </div>
      )}

      {model.loadError ? (
        <p role="alert" className="py-16 text-center text-sm font-bold text-[#1D6315]/70">
          {model.loadError}
        </p>
      ) : !model.loaded ? (
        <LoadingSkeleton />
      ) : steps.length === 0 ? (
        <p className="py-16 text-center text-sm text-[#1D6315]/60">
          {model.preparing
            ? "Zoovi is writing this chapter's questions. This page updates by itself."
            : "Zoovi hasn't prepared questions for this chapter yet."}
        </p>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto lg:flex-row lg:overflow-hidden">
          <aside className="shrink-0 border-b border-[#1D6315]/8 p-3 lg:overflow-y-auto lg:w-[270px] lg:border-b-0 lg:border-r lg:p-4">
            <StepRail
              steps={steps}
              selected={selected}
              finishSelected={selected === FINISH}
              onPick={pick}
              onFinish={() => pick(FINISH)}
              showFinish={finishable || model.approvedNow}
            />
          </aside>
          <main className="min-w-0 flex-1 px-4 py-6 sm:px-6 md:px-9 md:py-8 lg:overflow-y-auto">
            <div className="mx-auto flex max-w-[720px] flex-col gap-4">

              {selected === DEVICE ? (
                <DeviceFixRun
                  model={model}
                  steps={steps}
                  onOpenStep={pick}
                  onDone={() => pick(nextNeeding(steps, null)?.key ?? (finishable ? FINISH : steps[0]?.key ?? FINISH))}
                />
              ) : selected === FINISH || !step ? (
                <ReadyToApprove model={model} steps={steps} />
              ) : (
                <StepView
                  key={step.key}
                  step={step}
                  total={steps.length}
                  model={model}
                  sourceId={sourceId}
                  next={nextNeeding(steps, step.key)}
                  justDone={justDone === step.key}
                  onNext={() => {
                    const n = nextNeeding(steps, step.key);
                    pick(n?.key ?? FINISH);
                  }}
                />
              )}
            </div>
          </main>
        </div>
      )}

      {/* What went wrong, or needs a second look: above the work, never pushing it down. */}
      {(model.error || model.notice) && (
        <div className="pointer-events-none absolute inset-x-0 bottom-20 z-30 flex flex-col items-center gap-2 px-4 sm:bottom-5 sm:px-5">
          {model.error && (
            <p
              role="alert"
              className="pointer-events-auto max-w-lg rounded-2xl bg-red-600 px-4 py-2.5 text-[12.5px] font-bold text-white shadow-[0_16px_40px_-16px_rgba(185,28,28,0.7)]"
            >
              {model.error}
            </p>
          )}
          {model.notice && (
            <p
              role="status"
              className="pointer-events-auto flex max-w-lg items-center gap-2 rounded-2xl bg-amber-100 py-2 pl-4 pr-2 text-[12.5px] font-bold text-amber-900 shadow-[0_16px_40px_-16px_rgba(180,83,9,0.5)]"
            >
              {model.notice}
              <Button size="sm" variant="tertiary" iconOnly aria-label="Dismiss" onClick={model.clearNotice}>
                <X size={14} />
              </Button>
            </p>
          )}
        </div>
      )}

      {/* New questions elsewhere: a word that goes away by itself; the step keeps its New badge in the rail. */}
      <AnimatePresence>
        {arrivedWaiting.length > 0 && (
          <motion.div
            key="arrived"
            role="status"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            className="absolute bottom-20 right-4 z-30 flex max-w-[calc(100%-2rem)] sm:bottom-5 sm:right-5 sm:max-w-[calc(100%-2.5rem)] items-center gap-2.5 rounded-2xl bg-[#1D6315] py-2 pl-3.5 pr-2 text-[12.5px] text-white shadow-[0_16px_40px_-16px_rgba(29,99,21,0.7)]"
          >
            <Sparkles size={14} className="shrink-0 text-violet-200" aria-hidden />
            <span>
              New questions for{" "}
              {arrivedWaiting
                .map((k) => steps.find((s) => s.key === k))
                .filter((s) => !!s)
                .map((s) => `step ${s.index + 1}`)
                .join(", ")}
            </span>
            <Button size="sm" variant="secondary" tone="onDark" onClick={() => pick(arrivedWaiting[0])}>
              Show
            </Button>
            <Button size="sm" variant="tertiary" tone="onDark" iconOnly aria-label="Dismiss" onClick={model.clearArrived}>
              <X size={14} />
            </Button>
          </motion.div>
        )}
      </AnimatePresence>

      <ActivityDrawer
        open={activity}
        onClose={() => setActivity(false)}
        issues={model.issues}
        pkg={model.pkg}
        onShow={pick}
      />
    </div>
  );
}

/** The review's shape while it loads: a rail and a card, so nothing jumps when they arrive. */
function LoadingSkeleton() {
  return (
    <div role="status" aria-label="Loading the chapter" className="flex min-h-0 flex-1 animate-pulse">
      <div className="hidden w-[270px] shrink-0 flex-col gap-2 border-r border-[#1D6315]/8 p-4 lg:flex">
        <span className="mb-1 h-2.5 w-24 rounded-full bg-[#1D6315]/10" />
        {[0, 1, 2, 3].map((i) => (
          <span key={i} className="flex items-center gap-2.5 px-2.5 py-2">
            <span className="h-6 w-6 rounded-full bg-[#1D6315]/10" />
            <span className="flex flex-1 flex-col gap-1.5">
              <span className="h-2.5 w-3/4 rounded-full bg-[#1D6315]/10" />
              <span className="h-2 w-1/3 rounded-full bg-[#1D6315]/8" />
            </span>
          </span>
        ))}
      </div>
      <div className="flex-1 px-4 py-8 sm:px-6 md:px-9">
        <div className="mx-auto flex max-w-[720px] flex-col gap-4">
          <span className="h-2.5 w-20 rounded-full bg-[#1D6315]/10" />
          <span className="h-6 w-1/2 rounded-full bg-[#1D6315]/12" />
          <span className="mt-4 h-72 rounded-[22px] bg-white/70" />
        </div>
      </div>
    </div>
  );
}
