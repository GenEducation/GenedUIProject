"use client";

import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { MoreHorizontal, RotateCw, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { asError } from "@/utils/errors";
import { sourcesService } from "../services/sourcesService";
import { usePartnerStore, type Subject } from "../store/usePartnerStore";
import type { RegenerateStage } from "../types/sources";
import { DeleteConfirmationModal } from "./DeleteConfirmationModal";
import { isEffectivelyWorking } from "../utils/partnerLifecycle";

/** The parts a partner may redo, in the words a partner uses. */
export const REGENERATE_STAGES: { stage: RegenerateStage; label: string }[] = [
  { stage: "read_pages", label: "Reading the pages" },
  { stage: "concepts", label: "Finding the key concepts" },
  { stage: "printed_questions", label: "Finding the printed questions" },
  { stage: "lo_mapping", label: "Matching learning outcomes" },
  { stage: "figure_roles", label: "Sorting the figures" },
];

const MENU_WIDTH = 264;
const GAP = 6;

/**
 * Everything about a chapter that isn't its main action or its visuals, behind ⋯: redoing one part (advanced:
 * it spends model calls, so it sits behind a confirm and is never offered while the chapter works or once it is live), and
 * deleting it. The menu floats above the page, so the list's edge never clips it, and opens upwards when there is no room
 * below. Arrow keys move through it, Esc closes it and gives focus back to ⋯.
 */
export function ChapterMenu({
  subject,
  deleteBlocked,
  onDelete,
  onDone,
}: {
  subject: Subject;
  /** Why the chapter can't be deleted (a live chapter), or null. */
  deleteBlocked: string | null;
  onDelete: () => void;
  /** A part is being redone: the list refreshes. */
  onDone: () => void;
}) {
  const regenerate = usePartnerStore((s) => s.regenerateStage);
  const [open, setOpen] = useState(false);
  const [place, setPlace] = useState<{ top?: number; bottom?: number; right: number } | null>(null);
  const [stage, setStage] = useState<RegenerateStage | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sections, setSections] = useState<{ key: string; title: string }[]>([]);
  const [picked, setPicked] = useState<string[]>([]);
  const trigger = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const canRedo = !subject.lesson_status && !isEffectivelyWorking(subject) && subject.partner_state !== "live";

  // The chapter's sections, read when the menu opens; with none, the concepts option is hidden.
  useEffect(() => {
    if (!open || !canRedo || !subject.has_authoring) return;
    let cancelled = false;
    sourcesService
      .authoring(subject.id)
      .then((a) => {
        if (!cancelled) setSections(a.sections.map((x) => ({ key: x.key, title: x.title })));
      })
      .catch(() => {
        if (!cancelled) setSections([]);
      });
    return () => {
      cancelled = true;
    };
  }, [open, canRedo, subject.id, subject.has_authoring]);

  const close = useCallback((refocus = false) => {
    setOpen(false);
    if (refocus) trigger.current?.focus();
  }, []);

  // Placed against ⋯ in the window, below it when it fits, above it otherwise.
  useLayoutEffect(() => {
    if (!open || !trigger.current) return;
    const r = trigger.current.getBoundingClientRect();
    const height = menu.current?.offsetHeight ?? 260;
    const right = Math.max(8, window.innerWidth - r.right);
    setPlace(
      window.innerHeight - r.bottom >= height + GAP + 8 || r.top < height + GAP
        ? { top: r.bottom + GAP, right }
        : { bottom: window.innerHeight - r.top + GAP, right },
    );
  }, [open, sections.length]);

  // Closes on a click outside, on scroll or resize (it would float away from ⋯), and focuses its first item on open.
  useEffect(() => {
    if (!open) return;
    const outside = (e: MouseEvent) => {
      const t = e.target as Node;
      if (!menu.current?.contains(t) && !trigger.current?.contains(t)) close();
    };
    const away = (e: Event) => {
      if (!menu.current?.contains(e.target as Node)) close();
    };
    document.addEventListener("mousedown", outside);
    window.addEventListener("scroll", away, true);
    window.addEventListener("resize", away);
    return () => {
      document.removeEventListener("mousedown", outside);
      window.removeEventListener("scroll", away, true);
      window.removeEventListener("resize", away);
    };
  }, [open, close]);
  useEffect(() => {
    if (open && place) menu.current?.querySelector<HTMLElement>("[role=menuitem]:not([disabled])")?.focus();
  }, [open, place]);

  const onMenuKey = (e: React.KeyboardEvent) => {
    const items = [...(menu.current?.querySelectorAll<HTMLElement>("[role=menuitem]:not([disabled])") ?? [])];
    const at = items.indexOf(document.activeElement as HTMLElement);
    if (e.key === "Escape") {
      e.preventDefault();
      close(true);
    } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const next = (at + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length;
      items[next]?.focus();
    } else if (e.key === "Home" || e.key === "End") {
      e.preventDefault();
      items[e.key === "Home" ? 0 : items.length - 1]?.focus();
    } else if (e.key === "Tab") close();
  };

  const needsSections = stage === "concepts";
  const label = REGENERATE_STAGES.find((s) => s.stage === stage)?.label;

  const confirm = async () => {
    if (!stage || (needsSections && picked.length === 0)) return;
    setBusy(true);
    setError(null);
    try {
      await regenerate(subject.id, stage, needsSections ? picked : null);
      setStage(null);
      onDone();
    } catch (err) {
      const status = asError(err).status;
      setError(
        status === 409
          ? asError(err).message ||
              "This part can't be redone right now. The chapter is busy or has nothing saved for it."
          : status === 404
            ? "This chapter is no longer here."
            : "Couldn't redo this part. Please try again.",
      );
      onDone();
    } finally {
      setBusy(false);
    }
  };

  const item = "w-full !justify-start !rounded-lg";
  const heading = "px-3 pb-1 pt-2 text-[10px] font-black uppercase tracking-widest text-[#1D6315]/40";

  return (
    <span className="relative inline-flex" onClick={(e) => e.stopPropagation()}>
      <Button
        ref={trigger}
        iconOnly
        variant="outline"
        aria-label="More options"
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => (open ? close() : setOpen(true))}
      >
        <MoreHorizontal size={19} />
      </Button>
      {open &&
        createPortal(
          <div
            ref={menu}
            role="menu"
            aria-label={`More for ${subject.title}`}
            onKeyDown={onMenuKey}
            onClick={(e) => e.stopPropagation()}
            style={{
              position: "fixed",
              width: MENU_WIDTH,
              right: place?.right ?? 0,
              top: place?.top,
              bottom: place?.bottom,
              visibility: place ? "visible" : "hidden",
            }}
            className="z-[90] flex flex-col rounded-xl border border-[#1D6315]/10 bg-white p-1 shadow-[0_16px_40px_-12px_rgba(29,99,21,0.35)]"
          >
            {canRedo && (
              <>
                <p className={heading}>Redo a part · uses AI</p>
                {REGENERATE_STAGES.filter((s) => s.stage !== "concepts" || sections.length > 0).map((s) => (
                  <Button
                    key={s.stage}
                    role="menuitem"
                    variant="tertiary"
                    size="sm"
                    className={item}
                    onClick={() => {
                      close();
                      setError(null);
                      setPicked([]);
                      setStage(s.stage);
                    }}
                  >
                    {s.label}
                  </Button>
                ))}
              </>
            )}
            {canRedo && <hr className="my-1 border-[#1D6315]/8" />}
            <Button
              role="menuitem"
              variant="tertiary"
              size="sm"
              className={`${item} text-red-700 hover:!bg-red-50`}
              leadingIcon={<Trash2 size={15} />}
              disabled={deleteBlocked !== null}
              aria-describedby={deleteBlocked ? `delete-why-${subject.id}` : undefined}
              onClick={() => {
                close();
                onDelete();
              }}
            >
              Delete chapter
            </Button>
            {deleteBlocked && (
              <p id={`delete-why-${subject.id}`} className="px-3 pb-2 text-[11px] leading-snug text-[#1D6315]/55">
                {deleteBlocked}
              </p>
            )}
          </div>,
          document.body,
        )}
      <DeleteConfirmationModal
        isOpen={stage !== null}
        onClose={() => setStage(null)}
        onConfirm={() => void confirm()}
        title="Redo this part?"
        message={`Zoovi will redo "${label ?? ""}" for "${subject.title}". It uses AI and replaces what was saved for this part.${needsSections ? " Accepted questions under the sections you choose will need re-approval." : ""}`}
        confirmDisabled={needsSections && picked.length === 0}
        confirmLabel="Redo this part"
        cancelLabel="Cancel"
        tone="caution"
        icon={RotateCw}
        isLoading={busy}
        error={error}
      >
        {needsSections && (
          <fieldset className="mb-6 w-full max-h-48 overflow-auto text-left">
            <legend className="mb-1 text-xs font-bold text-[#1D6315]/60">Choose the sections to redo</legend>
            {sections.length > 1 && (
              <label className="flex items-center gap-2 border-b border-[#1D6315]/8 pb-1.5 mb-1 text-sm font-bold text-[#1D6315]">
                <input
                  type="checkbox"
                  checked={picked.length === sections.length}
                  ref={(el) => {
                    if (el) el.indeterminate = picked.length > 0 && picked.length < sections.length;
                  }}
                  onChange={(e) => setPicked(e.target.checked ? sections.map((x) => x.key) : [])}
                />
                All sections
              </label>
            )}
            {sections.map((sec) => (
              <label key={sec.key} className="flex items-center gap-2 py-1 text-sm text-[#1D6315]">
                <input
                  type="checkbox"
                  checked={picked.includes(sec.key)}
                  onChange={(e) =>
                    setPicked((p) => (e.target.checked ? [...p, sec.key] : p.filter((k) => k !== sec.key)))
                  }
                />
                {sec.title || sec.key}
              </label>
            ))}
          </fieldset>
        )}
      </DeleteConfirmationModal>
    </span>
  );
}
