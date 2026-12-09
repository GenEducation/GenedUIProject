"use client";

/**
 * Making the chapter device-ready without hunting for what to fix. The banner names how many questions keep the chapter off the
 * Zoovi device (only the ones its concepts need, never the spares); "Fix them" walks through exactly those, one at a time, each
 * with its fix already made, and ends on "Chapter is device-ready". Spares are offered after that, never before.
 */
import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { ArrowRight, Check, ChevronLeft, ChevronRight, Smartphone, SkipForward } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { typing } from "./Deck";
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
  const byId = new Map(pool.map((f) => [f.q.question_id, f]));
  // The run keeps the order it started with, so "Fix 2 of 3" keeps counting as fixes land and Previous/Next stay put.
  // A fix that appears mid-run (a concept newly short) joins at the end.
  const [started, setStarted] = useState<string[]>(() => pool.map((f) => f.q.question_id));
  const order = [...started, ...pool.map((f) => f.q.question_id).filter((id) => !started.includes(id))];
  /** Where the partner is in `order`; the fix shown is the first one still open from here. */
  const [cursor, setCursor] = useState(0);

  const isOpen = (id: string) => byId.has(id) && !skipped.has(id);
  const openAt = order.map((id, i) => ({ id, i })).filter((x) => isOpen(x.id));
  const here = openAt.find((x) => x.i >= cursor) ?? openAt[0];
  const current = here ? byId.get(here.id) : undefined;
  const prev = here ? [...openAt].reverse().find((x) => x.i < here.i) : undefined;
  const next = here ? openAt.find((x) => x.i > here.i) : undefined;
  const total = order.length;
  const position = (here?.i ?? 0) + 1;

  // The fix after this one is made while the partner reads this one.
  const { prefetchSuggestion } = model;
  const nextQ = next ? byId.get(next.id)?.q : undefined;
  useEffect(() => {
    if (nextQ && isLengthFix(nextQ)) prefetchSuggestion(nextQ);
  }, [nextQ, prefetchSuggestion]);

  /** Move to the fix at `i` in the run. */
  const go = (i: number | undefined) => {
    if (i !== undefined) setCursor(i);
  };

  // ← and → move between fixes, unless the keys belong to a field or a control that uses arrows itself.
  useEffect(() => {
    if (!here) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.shiftKey || typing(e.target)) return;
      const el = e.target as HTMLElement | null;
      if (el?.closest?.("[role=radiogroup],[role=listbox],[role=slider],[role=tablist],[role=menu],[role=dialog] [role=dialog]"))
        return;
      if (e.key === "ArrowRight" && next) go(next.i);
      else if (e.key === "ArrowLeft" && prev) go(prev.i);
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  // When a move leaves focus nowhere (on the page, or on a button that just became disabled), it lands on the new card,
  // so the next Tab starts from the fix in front rather than the top of the page.
  const card = useRef<HTMLElement>(null);
  const shownId = current?.q.question_id;
  useEffect(() => {
    const active = document.activeElement as HTMLElement | null;
    if (!shownId || !active) return;
    const lost = active === document.body || (active as HTMLButtonElement).disabled;
    const inNav = !!active.closest?.("nav[aria-label='Move between fixes']");
    if (lost || (inNav && (active as HTMLButtonElement).disabled)) card.current?.focus({ preventScroll: true });
  }, [shownId]);

  const switchTo = (m: "needed" | "spares") => {
    setMode(m);
    setSkipped(new Set());
    setStarted(model.fixes.filter((f) => (m === "needed" ? f.needed : !f.needed)).map((f) => f.q.question_id));
    setCursor(0);
  };
  const again = () => {
    setSkipped(new Set());
    setCursor(0);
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
            <Button variant="secondary" onClick={again}>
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
        <nav aria-label="Move between fixes" className="flex items-center gap-2">
          <Button
            size="sm"
            variant="tertiary"
            iconOnly
            aria-label="Previous fix"
            aria-keyshortcuts="ArrowLeft"
            title="Previous fix (←)"
            disabled={!prev}
            onClick={() => go(prev?.i)}
          >
            <ChevronLeft size={16} aria-hidden />
          </Button>
          <span className="text-[12.5px] font-black tabular-nums text-[#1D6315]/55" aria-live="polite">
            Fix {position} of {total}
          </span>
          <span className="flex items-center gap-1">
            {order.map((id, i) => {
              const done = !byId.has(id);
              const on = i === here?.i;
              const tone = on
                ? "w-5 bg-amber-500"
                : done
                  ? "w-3 bg-emerald-500"
                  : skipped.has(id)
                    ? "w-3 bg-[#1D6315]/25"
                    : "w-3 bg-[#1D6315]/12 hover:bg-[#1D6315]/30";
              return done || on ? (
                <span key={id} aria-hidden className={`h-1.5 rounded-full ${tone}`} />
              ) : (
                // eslint-disable-next-line no-restricted-syntax -- a 12px progress dot: Button's padding and sizes don't fit it
                <button
                  key={id}
                  type="button"
                  tabIndex={-1}
                  aria-label={`Go to fix ${i + 1}${skipped.has(id) ? " (put off)" : ""}`}
                  onClick={() => {
                    if (skipped.has(id))
                      setSkipped((s) => {
                        const n = new Set(s);
                        n.delete(id);
                        return n;
                      });
                    setCursor(i);
                  }}
                  className="grid h-4 place-items-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
                >
                  <span className={`block h-1.5 rounded-full transition-colors ${tone}`} />
                </button>
              );
            })}
          </span>
          <Button
            size="sm"
            variant="tertiary"
            iconOnly
            aria-label="Next fix"
            aria-keyshortcuts="ArrowRight"
            title="Next fix (→)"
            disabled={!next}
            onClick={() => go(next?.i)}
          >
            <ChevronRight size={16} aria-hidden />
          </Button>
          <span aria-hidden className="hidden text-[10.5px] font-bold text-[#1D6315]/35 md:inline">
            ← → to move
          </span>
        </nav>
      </header>

      <motion.article
        key={`${current.q.question_id}:${current.q.version}`}
        initial={{ opacity: 0, x: 24 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.22, ease: [0.2, 0.7, 0.2, 1] }}
        ref={card}
        tabIndex={-1}
        aria-label={current.q.question.body.prompt}
        className="flex flex-col gap-4 rounded-[22px] border border-[#1D6315]/8 bg-white p-5 outline-none focus-visible:ring-2 focus-visible:ring-amber-500 shadow-[0_1px_2px_rgba(29,99,21,0.05),0_12px_32px_-18px_rgba(29,99,21,0.35)]"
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
            onClick={() => {
              setSkipped((s) => new Set(s).add(current.q.question_id));
              setCursor((here?.i ?? 0) + 1);
            }}
          >
            Skip for now
          </Button>
        </div>
      </motion.article>
    </section>
  );
}
