"use client";

/**
 * Zoovi's drafts for one step, one at a time. The partner accepts, edits or rejects the card in front of them (A / E / R, or
 * the buttons), and the next one slides in; ← and → move without deciding. A decided card leaves the deck, so what is left is
 * always exactly what still needs them.
 *
 * Cards the Zoovi device can show come first. One it can't show has its fix offered underneath, so it can be fixed and
 * accepted in one go; accepting it as it is stays a choice (it then works in the app only).
 */
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check, CheckCheck, ChevronLeft, ChevronRight, PenLine, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { REASONS } from "./constants";
import { ZooviCard } from "./cards";
import { QuestionForm } from "./forms";
import { isDoubted, type TodoItem } from "./model";
import { fitOf } from "./deviceFix";
import type {
  AddedQuestion,
  AuthoringConcept,
  AuthoringSection,
  BankQuestion,
  RejectionReason,
} from "../../types/sources";

type ZooviItem = Extract<TodoItem, { kind: "zoovi" }>;

/** True while the partner is typing somewhere: keys then belong to the field, not the deck. */
export function typing(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  return !!el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));
}

export function Deck({
  stepKey,
  items,
  busy,
  sections,
  concepts,
  onAccept,
  onReject,
  onEdit,
  onAcceptMany,
  recommended = 0,
  onAcceptRecommended,
  deviceFix,
  extra,
}: {
  /** The fix offered under a card the Zoovi device can't show. */
  deviceFix?: (q: BankQuestion) => React.ReactNode;
  /** How many of these the backend recommends accepting (one per independent family); 0 without its review. */
  recommended?: number;
  onAcceptRecommended?: () => void;
  /** More tools for the deck's toolbar (asking Zoovi for more). */
  extra?: React.ReactNode;
  stepKey: string;
  items: ZooviItem[];
  busy: string | null;
  sections: AuthoringSection[];
  concepts: AuthoringConcept[];
  onAccept: (q: BankQuestion) => void;
  onReject: (q: BankQuestion, reason: RejectionReason, note: string) => void;
  onEdit: (q: BankQuestion, body: AddedQuestion) => void;
  onAcceptMany: (qs: BankQuestion[]) => void;
}) {
  const [pos, setPos] = useState(0);
  const [mode, setMode] = useState<"view" | "reject" | "edit">("view");
  const [dir, setDir] = useState(1);
  /** A word on the decision just made, so a card leaving never goes unexplained. */
  const [flash, setFlash] = useState<{ what: "Accepted" | "Rejected" | "Saved"; n: number } | null>(null);
  useEffect(() => {
    if (!flash) return;
    const t = setTimeout(() => setFlash(null), 1600);
    return () => clearTimeout(t);
  }, [flash]);
  const said = (what: "Accepted" | "Rejected" | "Saved") => setFlash({ what, n: Date.now() });
  const accept = (q: BankQuestion) => {
    said("Accepted");
    onAccept(q);
  };
  const at = Math.min(pos, Math.max(items.length - 1, 0));
  const item = items[at];
  const verified = items.filter((i) => !isDoubted(i.q)).map((i) => i.q);
  const working = item ? busy === item.q.question_id : false;

  const move = (by: number) => {
    if (items.length < 2) return;
    setDir(by);
    setMode("view");
    setPos((p) => (Math.min(p, items.length - 1) + by + items.length) % items.length);
  };

  useEffect(() => {
    if (!item || mode !== "view") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || typing(e.target) || working) return;
      const k = e.key.toLowerCase();
      if (k === "a") accept(item.q);
      else if (k === "r") setMode("reject");
      else if (k === "e") setMode("edit");
      else if (e.key === "ArrowRight") move(1);
      else if (e.key === "ArrowLeft") move(-1);
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (!item) return null;

  return (
    <section aria-label="Questions to decide" className={`flex flex-col gap-3 ${items.length > 1 ? "mb-5" : ""}`}>
      {/* Wraps rather than pushing a button off a narrow screen. */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <p className="whitespace-nowrap text-[12px] font-black tabular-nums text-[#1D6315]/55">
          Question {at + 1} of {items.length}
        </p>
        <span className="flex gap-1" aria-hidden>
          {items.map((i, n) => (
            <span
              key={i.id}
              className={`h-1.5 rounded-full transition-all ${n === at ? "w-5 bg-[#287624]" : "w-1.5 bg-[#1D6315]/15"}`}
            />
          ))}
        </span>
        {items.length > 1 && (
          <span className="-ml-1 flex">
            <Button size="sm" variant="tertiary" iconOnly aria-label="Previous question" onClick={() => move(-1)}>
              <ChevronLeft size={16} />
            </Button>
            <Button size="sm" variant="tertiary" iconOnly aria-label="Next question" onClick={() => move(1)}>
              <ChevronRight size={16} />
            </Button>
          </span>
        )}
        <span className="flex-1" />
        <AnimatePresence>
          {flash && (
            <motion.span
              key={flash.n}
              role="status"
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11.5px] font-black ${
                flash.what === "Accepted" ? "bg-emerald-600 text-white" : "bg-[#1D6315]/10 text-[#1D6315]/70"
              }`}
            >
              {flash.what === "Accepted" ? <Check size={12} strokeWidth={3} aria-hidden /> : <X size={12} aria-hidden />}
              {flash.what}
            </motion.span>
          )}
        </AnimatePresence>
        {extra}
        {recommended > 0 && onAcceptRecommended ? (
          <Button
            size="sm"
            variant="tertiary"
            leadingIcon={<CheckCheck size={14} />}
            loading={busy === `rec:${stepKey}`}
            title="One question from each independent family: enough to cover the step without near-duplicates"
            onClick={onAcceptRecommended}
          >
            Accept {recommended} recommended
          </Button>
        ) : verified.length > 1 && (
          <Button
            size="sm"
            variant="tertiary"
            leadingIcon={<CheckCheck size={14} />}
            loading={busy === `all:${stepKey}`}
            onClick={() => onAcceptMany(verified)}
          >
            Accept all {verified.length} verified
          </Button>
        )}
      </div>

      <div className="relative">
        {/* The questions still waiting, as a stack behind the one in front. */}
        {items.length > 1 && (
          <span
            aria-hidden
            className="absolute inset-x-4 -bottom-2.5 h-10 rounded-[20px] border border-[#1D6315]/10 bg-white shadow-[0_6px_16px_-12px_rgba(29,99,21,0.4)]"
          />
        )}
        {items.length > 2 && (
          <span
            aria-hidden
            className="absolute inset-x-9 -bottom-5 h-10 rounded-[18px] border border-[#1D6315]/8 bg-white/70"
          />
        )}
        <AnimatePresence mode="popLayout" initial={false} custom={dir}>
          <motion.article
            key={item.id}
            aria-label={item.q.question.body.prompt}
            initial={{ opacity: 0, x: 28 * dir, scale: 0.98 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: -28 * dir, scale: 0.98 }}
            transition={{ duration: 0.22, ease: [0.2, 0.7, 0.2, 1] }}
            className={`relative z-10 rounded-[22px] border bg-white shadow-[0_1px_2px_rgba(29,99,21,0.05),0_12px_32px_-18px_rgba(29,99,21,0.35)] ${
              isDoubted(item.q) ? "border-amber-200" : "border-[#1D6315]/8"
            }`}
          >
            {mode === "edit" ? (
              <div className="p-4">
                <QuestionForm
                  lockPlace
                  initial={item.q.question.body}
                  sections={sections}
                  concepts={concepts}
                  submitLabel="Save changes"
                  onDone={(body) => {
                    setMode("view");
                    said("Saved");
                    onEdit(item.q, body);
                  }}
                  onCancel={() => setMode("view")}
                />
              </div>
            ) : (
              <>
                <div className="flex flex-col gap-4 p-4 sm:p-5 sm:pb-4">
                  <ZooviCard q={item.q} fresh={item.fresh} count={item.count} />
                  {fitOf(item.q) === "app_only" && deviceFix?.(item.q)}
                </div>
                {mode === "reject" ? (
                  <RejectPanel
                    busy={working}
                    onCancel={() => setMode("view")}
                    onReject={(reason, note) => {
                      setMode("view");
                      said("Rejected");
                      onReject(item.q, reason, note);
                    }}
                  />
                ) : (
                  /* Kept in reach at the bottom of the screen while a long card scrolls; one row on a phone, where Edit and
                  Reject show as icons. From 1024px the step scrolls inside a padded area (32px), which the offset cancels so
                  the bar sits on the edge. */
                  <div className="sticky bottom-0 z-10 flex items-center gap-2 rounded-b-[22px] lg:-bottom-8 border-t border-[#1D6315]/6 bg-white/95 px-4 py-3 backdrop-blur sm:px-5 sm:py-3.5">
                    <Button
                      className="flex-1 sm:flex-none"
                      leadingIcon={<Check size={16} />}
                      loading={working}
                      variant={fitOf(item.q) === "app_only" && deviceFix ? "outline" : undefined}
                      title={
                        fitOf(item.q) === "app_only"
                          ? "Accept it as it is: it counts in the app, but won't be on the Zoovi device"
                          : undefined
                      }
                      onClick={() => accept(item.q)}
                    >
                      {fitOf(item.q) === "app_only" && deviceFix ? "Accept as it is" : "Accept"}
                      <Kbd>A</Kbd>
                    </Button>
                    <Button
                      variant="outline"
                      aria-label="Edit"
                      leadingIcon={<PenLine size={15} />}
                      onClick={() => setMode("edit")}
                    >
                      <span className="hidden sm:inline">Edit</span>
                      <Kbd>E</Kbd>
                    </Button>
                    <Button
                      variant="tertiary"
                      aria-label="Reject"
                      leadingIcon={<X size={15} />}
                      onClick={() => setMode("reject")}
                    >
                      <span className="hidden sm:inline">Reject</span>
                      <Kbd>R</Kbd>
                    </Button>
                  </div>
                )}
              </>
            )}
          </motion.article>
        </AnimatePresence>
      </div>
    </section>
  );
}

function Kbd({ children }: { children: React.ReactNode }) {
  return (
    <kbd
      aria-hidden
      className="ml-1.5 hidden rounded-[5px] border border-current/20 px-1 text-[10px] font-bold leading-[14px] opacity-60 md:inline-block"
    >
      {children}
    </kbd>
  );
}

/** Why the question goes: one tap on a reason, an optional note, then reject. */
function RejectPanel({
  busy,
  onReject,
  onCancel,
}: {
  busy: boolean;
  onReject: (reason: RejectionReason, note: string) => void;
  onCancel: () => void;
}) {
  const [reason, setReason] = useState<RejectionReason | null>(null);
  const [note, setNote] = useState("");
  // Opened below the card: bring it into view and put focus on the first reason, ready for a tap or the arrow keys.
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    box.current?.scrollIntoView?.({ behavior: "smooth", block: "nearest" });
    box.current?.querySelector<HTMLButtonElement>("[role=radio]")?.focus({ preventScroll: true });
  }, []);
  return (
    <div
      ref={box}
      onKeyDown={(e) => e.key === "Escape" && (e.stopPropagation(), onCancel())}
      className="flex flex-col gap-3 rounded-b-[22px] border-t border-[#1D6315]/6 bg-[#F7F4EA] px-5 py-4"
    >
      <p id="reject-why" className="text-[12px] font-black text-[#1D6315]">
        Why reject it?
      </p>
      <div role="radiogroup" aria-labelledby="reject-why" className="flex flex-wrap gap-1.5">
        {REASONS.map((r) => {
          const on = reason === r.value;
          return (
            // eslint-disable-next-line no-restricted-syntax -- a selectable reason chip, one of a radio group.
            <button
              key={r.value}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => setReason(r.value)}
              className={`rounded-full border px-3 py-1.5 text-[12px] font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#287624] ${
                on
                  ? "border-[#1D6315] bg-[#1D6315] text-white"
                  : "border-[#1D6315]/12 bg-white text-[#1D6315]/75 hover:border-[#1D6315]/30"
              }`}
            >
              {r.label}
            </button>
          );
        })}
      </div>
      <input
        aria-label="A note for Zoovi (optional)"
        className="w-full rounded-xl border border-[#1D6315]/12 bg-white px-3 py-2 text-[13px] text-[#1D6315] placeholder:text-[#1D6315]/35 focus:outline-none focus:border-[#287624] focus:ring-2 focus:ring-[#287624]/15"
        maxLength={500}
        placeholder="A note for Zoovi (optional)"
        value={note}
        onChange={(e) => setNote(e.target.value)}
      />
      <div className="flex gap-2">
        <Button
          size="sm"
          variant="secondary"
          disabled={!reason}
          loading={busy}
          onClick={() => reason && onReject(reason, note)}
        >
          Reject question
        </Button>
        <Button size="sm" variant="tertiary" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </div>
  );
}
