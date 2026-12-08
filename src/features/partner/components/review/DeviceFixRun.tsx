"use client";

/**
 * Making the chapter device-ready without hunting for what to fix. The banner names how many questions keep the chapter off the
 * Zoovi device (only the ones its concepts need, never the spares); "Fix them" walks through exactly those, one at a time, each
 * with its fix already made, and ends on "Chapter is device-ready". Spares are offered after that, never before.
 */
import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { ArrowRight, Check, Smartphone, SkipForward } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { DeviceFixPanel } from "./DeviceFixPanel";
import { ZooviCard, chip } from "./cards";
import { deviceFixes, isLengthFix } from "./deviceFix";
import type { ReviewStep } from "./model";
import type { ReviewModel } from "./useReviewModel";

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** One line under the top bar, only while the chapter still needs device fixes. */
export function DeviceBanner({ model, onFix }: { model: ReviewModel; onFix: () => void }) {
  const n = model.neededFixes.length;
  if (!n) return null;
  return (
    <div
      role="status"
      className="flex shrink-0 items-center gap-x-3 gap-y-2 border-b border-amber-200 bg-amber-50 px-4 py-2 text-[12.5px] text-amber-900 sm:flex-wrap sm:py-2.5 md:px-6"
    >
      <Smartphone size={15} className="shrink-0" aria-hidden />
      <span className="min-w-0 flex-1">
        <span className="font-black">
          {plural(n, "question")} {n === 1 ? "keeps" : "keep"} this chapter off the Zoovi device.
        </span>{" "}
        <span className="hidden text-amber-900/75 sm:inline">Each one has its fix ready. They still count in the app.</span>
      </span>
      <Button size="sm" variant="secondary" trailingIcon={<ArrowRight size={14} />} onClick={onFix}>
        Fix {n === 1 ? "it" : "them"}
      </Button>
    </div>
  );
}

export function DeviceFixRun({
  model,
  steps,
  onOpenStep,
  onDone,
}: {
  model: ReviewModel;
  steps: ReviewStep[];
  onOpenStep: (key: string) => void;
  /** Back to the review: the next step that needs the partner, or the finish screen. */
  onDone: () => void;
}) {
  const [mode, setMode] = useState<"needed" | "spares">("needed");
  /** Put off for now: still counted, shown again on "Go through them again". */
  const [skipped, setSkipped] = useState<Set<string>>(() => new Set());
  const pool = model.fixes.filter((f) => (mode === "needed" ? f.needed : !f.needed));
  const list = pool.filter((f) => !skipped.has(f.q.question_id));
  // The run's size is what there was when it started, so "Fix 2 of 3" keeps counting as fixes land.
  const [started, setStarted] = useState(() => list.length);
  const total = Math.max(started, list.length);
  const current = list[0];
  const position = total - list.length + 1;

  // The fix after this one is made while the partner reads this one.
  const { prefetchSuggestion } = model;
  const nextQ = list[1]?.q;
  useEffect(() => {
    if (nextQ && isLengthFix(nextQ)) prefetchSuggestion(nextQ);
  }, [nextQ, prefetchSuggestion]);

  const switchTo = (m: "needed" | "spares") => {
    setMode(m);
    setSkipped(new Set());
    setStarted(model.fixes.filter((f) => (m === "needed" ? f.needed : !f.needed)).length);
  };

  if (!current) {
    const spares = model.fixes.filter((f) => !f.needed).length;
    const allDone = mode === "spares" || model.neededFixes.length === 0;
    // Questions its concepts need that the partner chose to keep app-only: the run is over, but the chapter isn't device-ready.
    const keptNeeded = deviceFixes(model.pkg).filter((f) => f.needed && model.keptAppOnly.has(f.q.question_id)).length;
    const readyNow = allDone && keptNeeded === 0;
    return (
      <section aria-label="Device fixes" className="mx-auto flex max-w-lg flex-col items-center gap-4 py-10 text-center">
        <motion.span
          initial={{ scale: 0.6, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: "spring", stiffness: 260, damping: 18 }}
          className={`grid h-16 w-16 place-items-center rounded-full text-white ${readyNow ? "bg-emerald-600" : "bg-amber-500"}`}
        >
          {readyNow ? <Check size={30} strokeWidth={3} aria-hidden /> : <Smartphone size={28} aria-hidden />}
        </motion.span>
        <h2 className="text-2xl font-black tracking-tight text-[#1D6315]">
          {readyNow
            ? "Chapter is device-ready"
            : allDone
              ? "Device fixes done"
              : `${plural(skipped.size, "fix", "fixes")} put off for now`}
        </h2>
        <p className="text-[13.5px] text-[#1D6315]/65">
          {readyNow
            ? "Every concept can be finished on the Zoovi device."
            : allDone
              ? `You kept ${plural(keptNeeded, "question")} app-only, so ${keptNeeded === 1 ? "its concept" : "their concepts"} can't be finished on the Zoovi device yet. Everything still works in the app.`
              : "The chapter isn't device-ready until they're fixed or kept app-only."}
        </p>
        <div className="flex flex-wrap justify-center gap-2">
          {!allDone && (
            <Button variant="secondary" onClick={() => setSkipped(new Set())}>
              Go through them again
            </Button>
          )}
          {allDone && mode === "needed" && spares > 0 && (
            <Button variant="outline" onClick={() => switchTo("spares")}>
              {plural(spares, "optional fix", "optional fixes")} add spares
            </Button>
          )}
          <Button trailingIcon={<ArrowRight size={15} />} onClick={onDone}>
            Back to the review
          </Button>
        </div>
      </section>
    );
  }

  const step = steps.find((s) => s.key === current.sectionKey);
  return (
    <section aria-label="Device fixes" className="flex flex-col gap-4">
      <header className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <Smartphone size={18} className="text-amber-700" aria-hidden />
        <h2 className="text-[21px] font-black tracking-tight text-[#1D6315]">
          {mode === "needed" ? "Make the chapter device-ready" : "Optional device fixes"}
        </h2>
        <span className="flex-1" />
        <span className="text-[12.5px] font-black tabular-nums text-[#1D6315]/55">
          Fix {position} of {total}
        </span>
        <span className="flex gap-1" aria-hidden>
          {Array.from({ length: total }, (_, i) => (
            <span
              key={i}
              className={`h-1.5 rounded-full ${i < position - 1 ? "w-3 bg-emerald-500" : i === position - 1 ? "w-5 bg-amber-500" : "w-3 bg-[#1D6315]/12"}`}
            />
          ))}
        </span>
      </header>

      <motion.article
        key={`${current.q.question_id}:${current.q.version}`}
        initial={{ opacity: 0, x: 24 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.22, ease: [0.2, 0.7, 0.2, 1] }}
        aria-label={current.q.question.body.prompt}
        className="flex flex-col gap-4 rounded-[22px] border border-[#1D6315]/8 bg-white p-5 shadow-[0_1px_2px_rgba(29,99,21,0.05),0_12px_32px_-18px_rgba(29,99,21,0.35)]"
      >
        <div className="flex flex-wrap items-center gap-2 text-[12px] text-[#1D6315]/55">
          <span className="font-bold">
            Step {(step?.index ?? 0) + 1} · {step?.name ?? current.sectionKey}
          </span>
          {/* The card itself says Accepted; only a draft needs saying here. */}
          {current.q.state !== "accepted" && <span className={`${chip} bg-violet-50 text-violet-700`}>Still to decide</span>}
          <span className="flex-1" />
          <Button size="sm" variant="tertiary" onClick={() => onOpenStep(current.sectionKey)}>
            Open the step
          </Button>
        </div>
        <ZooviCard q={current.q} />
        <DeviceFixPanel
          key={`${current.q.question_id}:${current.q.version}`}
          q={current.q}
          model={model}
          needed={current.needed}
        />
        <div className="flex justify-end">
          <Button
            size="sm"
            variant="tertiary"
            leadingIcon={<SkipForward size={14} />}
            onClick={() => setSkipped((prev) => new Set(prev).add(current.q.question_id))}
          >
            Skip for now
          </Button>
        </div>
      </motion.article>
    </section>
  );
}
