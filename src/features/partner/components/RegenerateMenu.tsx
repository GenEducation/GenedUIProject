"use client";

import React, { useEffect, useState } from "react";
import { MoreHorizontal, RotateCw } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { asError } from "@/utils/errors";
import { sourcesService } from "../services/sourcesService";
import { usePartnerStore, type Subject } from "../store/usePartnerStore";
import type { RegenerateStage } from "../types/sources";
import { DeleteConfirmationModal } from "./DeleteConfirmationModal";

/** The parts a partner may redo, in the words a partner uses. */
export const REGENERATE_STAGES: { stage: RegenerateStage; label: string }[] = [
  { stage: "read_pages", label: "Reading the pages" },
  { stage: "concepts", label: "Finding the key concepts" },
  { stage: "printed_questions", label: "Finding the printed questions" },
  { stage: "lo_mapping", label: "Matching learning outcomes" },
  { stage: "figure_roles", label: "Sorting the figures" },
];

/**
 * Advanced menu: redo one part of a chapter. It spends model calls, so it sits behind a menu and an explicit confirm,
 * never as a retry. Not offered while the chapter is working.
 */
export function RegenerateMenu({
  subject,
  onDone,
}: {
  subject: Subject;
  onDone: () => void;
}) {
  const regenerate = usePartnerStore((s) => s.regenerateStage);
  const [open, setOpen] = useState(false);
  const [stage, setStage] = useState<RegenerateStage | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sections, setSections] = useState<{ key: string; title: string }[]>([]);
  const [picked, setPicked] = useState<string[]>([]);
  const live = subject.partner_state === "live";
  // The chapter's sections, read when the menu opens; with none, the concepts option is hidden.
  useEffect(() => {
    if (!open || live || !subject.has_authoring) return;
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
  }, [open, live, subject.id, subject.has_authoring]);
  if (live) return null;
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

  return (
    <span className="relative inline-flex" onClick={(e) => e.stopPropagation()}>
      <Button
        iconOnly
        variant="outline"
        aria-label="More options"
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => setOpen((o) => !o)}
      >
        <MoreHorizontal size={19} />
      </Button>
      {open && (
        <div
          role="menu"
          aria-label="Advanced"
          className="absolute right-0 top-full z-20 mt-1 w-64 rounded-xl border border-[#1D6315]/10 bg-white p-1 shadow-lg"
        >
          <p className="px-3 pt-2 pb-1 text-[10px] font-black uppercase tracking-widest text-[#1D6315]/40">
            Redo a part
          </p>
          {REGENERATE_STAGES.filter(
            (s) => s.stage !== "concepts" || sections.length > 0,
          ).map((s) => (
            <Button
              key={s.stage}
              role="menuitem"
              variant="tertiary"
              size="sm"
              className="w-full justify-start"
              onClick={() => {
                setOpen(false);
                setError(null);
                setPicked([]);
                setStage(s.stage);
              }}
            >
              {s.label}
            </Button>
          ))}
        </div>
      )}
      <DeleteConfirmationModal
        isOpen={stage !== null}
        onClose={() => setStage(null)}
        onConfirm={() => void confirm()}
        title="Redo this part?"
        message={`GenEd will redo "${label ?? ""}" for "${subject.title}". It uses AI and replaces what was saved for this part.${needsSections ? " Accepted questions under the sections you choose will need re-approval." : ""}`}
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
            <legend className="mb-1 text-xs font-bold text-[#1D6315]/60">
              Choose the sections to redo
            </legend>
            {sections.map((sec) => (
              <label key={sec.key} className="flex items-center gap-2 py-1 text-sm text-[#1D6315]">
                <input
                  type="checkbox"
                  checked={picked.includes(sec.key)}
                  onChange={(e) =>
                    setPicked((p) =>
                      e.target.checked ? [...p, sec.key] : p.filter((k) => k !== sec.key),
                    )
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
