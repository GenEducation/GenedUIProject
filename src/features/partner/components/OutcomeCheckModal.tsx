"use client";

import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ListChecks } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { asError } from "@/utils/errors";
import { sourcesService } from "../services/sourcesService";
import { usePartnerStore, type Subject } from "../store/usePartnerStore";
import type { OutcomeCheck, OutcomeCheckDecisions } from "../types/sources";

interface OutcomeCheckModalProps {
  subject: Subject | null;
  onClose: () => void;
}

type ConceptChoice = "add" | "supporting";
type SectionChoice = "add_outcome" | "supporting_reading";

/** Pages typed as "3, 5" (a comma or space between them) as page numbers; anything else is ignored. */
export function parsePages(text: string): number[] {
  return [
    ...new Set(
      text
        .split(/[\s,]+/)
        .map((p) => Number(p))
        .filter((p) => Number.isInteger(p) && p > 0),
    ),
  ].sort((a, b) => a - b);
}

/** The outcome check (backend `GET/POST /v1/sources/{id}/outcome-check`): which chosen outcomes the pages teach (with
 * page and quote), which they do not, and what else they teach. Nothing is pre-ticked; "Select all suggested" ticks
 * every outcome GenEd found missing. Confirming continues the chapter by itself: nothing is run again here. */
export function OutcomeCheckModal({
  subject,
  onClose,
}: OutcomeCheckModalProps) {
  const confirm = usePartnerStore((s) => s.confirmOutcomeCheck);
  const [check, setCheck] = useState<OutcomeCheck | null>(null);
  const [remove, setRemove] = useState<Set<string>>(new Set());
  const [pages, setPages] = useState<Record<string, string>>({});
  const [concepts, setConcepts] = useState<Record<string, ConceptChoice>>({});
  const [sections, setSections] = useState<Record<string, SectionChoice>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!subject) return;
    setCheck(null);
    setRemove(new Set());
    setPages({});
    setConcepts({});
    setSections({});
    setError(null);
    let live = true;
    sourcesService
      .outcomeCheck(subject.id)
      .then((c) => live && setCheck(c))
      .catch(
        (err) =>
          live &&
          setError(asError(err).message ?? "Couldn't load the outcome check."),
      );
    return () => {
      live = false;
    };
  }, [subject]);

  if (!subject) return null;

  function toggleRemove(code: string) {
    setRemove((cur) => {
      const next = new Set(cur);
      if (next.has(code)) next.delete(code);
      else next.add(code);
      return next;
    });
  }

  function decisions(): OutcomeCheckDecisions {
    const c = check;
    const keep = Object.entries(pages)
      .map(([lo_code, text]) => ({ lo_code, pages: parsePages(text) }))
      .filter((k) => k.pages.length > 0 && !remove.has(k.lo_code));
    const addFor = (key: string) =>
      c?.also_taught.find((x) => x.key === key)?.suggested_lo_code ?? null;
    const sectionAdd = (key: string) =>
      c?.also_taught.find((x) => x.section_key === key && x.suggested_lo_code)
        ?.suggested_lo_code ?? undefined;
    return {
      remove: [...remove],
      add: [
        ...new Set(
          Object.entries(concepts)
            .filter(([, v]) => v === "add")
            .map(([k]) => addFor(k))
            .filter((x): x is string => !!x),
        ),
      ],
      keep,
      supporting: Object.entries(concepts)
        .filter(([, v]) => v === "supporting")
        .map(([k]) => k),
      sections: Object.entries(sections).map(([section_key, choice]) => ({
        section_key,
        choice,
        ...(choice === "add_outcome"
          ? { lo_code: sectionAdd(section_key) }
          : {}),
      })),
    };
  }

  const d = check ? decisions() : null;
  const answered =
    !!d &&
    (d.remove.length > 0 ||
      d.add.length > 0 ||
      d.keep.length > 0 ||
      d.supporting.length > 0 ||
      d.sections.length > 0);

  async function save() {
    if (!subject || !d || !answered) return;
    setBusy(true);
    setError(null);
    try {
      await confirm(subject.id, d);
      onClose();
    } catch (err) {
      setError(
        asError(err).message ?? "Couldn't save your answers. Try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <AnimatePresence>
      <motion.div
        key="backdrop"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={busy ? undefined : onClose}
        className="fixed inset-0 bg-black/40 backdrop-blur-[2px] z-[100]"
      />
      <motion.div
        key="dialog"
        role="dialog"
        aria-label="Outcome check"
        initial={{ opacity: 0, scale: 0.95, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 20 }}
        className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-2xl bg-white rounded-[2rem] shadow-2xl z-[101] p-8 max-h-[90vh] overflow-y-auto"
      >
        <div className="mb-5 w-12 h-12 rounded-2xl flex items-center justify-center bg-[#287624]/10 text-[#287624]">
          <ListChecks size={24} />
        </div>
        <h3 className="text-xl font-bold text-[#1D6315] mb-2">Outcome check</h3>
        <p className="text-sm text-[#1D6315]/60 leading-relaxed mb-4">
          Here is what these pages teach against the outcomes you chose. Decide
          what to do about the rest and confirm: GenEd then continues by itself,
          you do not need to run anything again.
        </p>
        {!check && !error && (
          <p className="text-sm">Loading the outcome check...</p>
        )}
        {check && (
          <div className="flex flex-col gap-5 mb-5">
            {check.found.length > 0 && (
              <section aria-label="Found">
                <h4 className="text-sm font-bold text-[#1D6315] mb-2">
                  Found in these pages
                </h4>
                <ul className="flex flex-col gap-2">
                  {check.found.map((f) => (
                    <li
                      key={f.lo_code}
                      className="px-3 py-2 rounded-xl border border-[#1D6315]/10 text-sm text-[#1D6315]"
                    >
                      <span className="font-semibold">{f.lo_code}</span>
                      {f.name && (
                        <span className="block text-[#1D6315]/60">
                          {f.name}
                        </span>
                      )}
                      <span className="block text-xs mt-0.5">
                        Page {f.page}: &ldquo;{f.quote}&rdquo;
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {check.not_found.length > 0 && (
              <section aria-label="Not found">
                <div className="flex items-center justify-between mb-2">
                  <h4 className="text-sm font-bold text-[#1D6315]">
                    Not found in these pages
                  </h4>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      setRemove(new Set(check.not_found.map((n) => n.lo_code)))
                    }
                  >
                    Select all suggested
                  </Button>
                </div>
                <ul className="flex flex-col gap-2">
                  {check.not_found.map((n) => (
                    <li
                      key={n.lo_code}
                      className="px-3 py-2 rounded-xl border border-[#1D6315]/10 text-sm text-[#1D6315]"
                    >
                      <label className="flex items-start gap-3">
                        <input
                          type="checkbox"
                          className="mt-1"
                          aria-label={`Remove ${n.lo_code}`}
                          checked={remove.has(n.lo_code)}
                          onChange={() => toggleRemove(n.lo_code)}
                        />
                        <span className="flex-1 min-w-0">
                          <span className="font-semibold">{n.lo_code}</span>
                          {n.name && (
                            <span className="block text-[#1D6315]/60">
                              {n.name}
                            </span>
                          )}
                          <span className="block text-xs mt-0.5">
                            {n.reason}
                          </span>
                          {n.still_not_found && (
                            <span className="block text-xs font-semibold text-amber-700">
                              Still not found on page(s){" "}
                              {n.kept_pages.join(", ")}: remove it or name other
                              pages.
                            </span>
                          )}
                        </span>
                      </label>
                      <label className="block mt-2 text-xs">
                        Keep: it&apos;s on page(s)
                        <input
                          type="text"
                          inputMode="numeric"
                          aria-label={`Keep ${n.lo_code} on pages`}
                          placeholder="3, 5"
                          className="ml-2 w-28 border border-[#1D6315]/20 rounded px-2 py-1"
                          value={pages[n.lo_code] ?? ""}
                          onChange={(e) =>
                            setPages((cur) => ({
                              ...cur,
                              [n.lo_code]: e.target.value,
                            }))
                          }
                        />
                      </label>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {check.also_taught.length > 0 && (
              <section aria-label="Also taught here">
                <h4 className="text-sm font-bold text-[#1D6315] mb-2">
                  Also taught here
                </h4>
                <ul className="flex flex-col gap-2">
                  {check.also_taught.map((c) => (
                    <li
                      key={c.key}
                      className="px-3 py-2 rounded-xl border border-[#1D6315]/10 text-sm text-[#1D6315]"
                    >
                      <span className="font-semibold">{c.title}</span>
                      <span className="block text-xs text-[#1D6315]/60">
                        Matches none of your chosen outcomes.
                      </span>
                      <div className="flex flex-wrap gap-4 mt-1 text-xs">
                        {c.suggested_lo_code && (
                          <label className="flex items-center gap-1">
                            <input
                              type="radio"
                              name={`concept-${c.key}`}
                              checked={concepts[c.key] === "add"}
                              onChange={() =>
                                setConcepts((cur) => ({
                                  ...cur,
                                  [c.key]: "add",
                                }))
                              }
                            />
                            Add suggested outcome {c.suggested_lo_code}
                          </label>
                        )}
                        <label className="flex items-center gap-1">
                          <input
                            type="radio"
                            name={`concept-${c.key}`}
                            checked={
                              concepts[c.key] === "supporting" || c.supporting
                            }
                            onChange={() =>
                              setConcepts((cur) => ({
                                ...cur,
                                [c.key]: "supporting",
                              }))
                            }
                          />
                          Keep as supporting
                        </label>
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {check.supporting_sections.length > 0 && (
              <section aria-label="Sections with no outcome">
                <h4 className="text-sm font-bold text-[#1D6315] mb-2">
                  Sections that teach only supporting ideas
                </h4>
                <ul className="flex flex-col gap-2">
                  {check.supporting_sections.map((s) => {
                    const canAdd = check.also_taught.some(
                      (c) =>
                        c.section_key === s.section_key && c.suggested_lo_code,
                    );
                    return (
                      <li
                        key={s.section_key}
                        className="px-3 py-2 rounded-xl border border-[#1D6315]/10 text-sm text-[#1D6315]"
                      >
                        <span className="font-semibold">{s.title}</span>
                        <div className="flex flex-wrap gap-4 mt-1 text-xs">
                          {canAdd && (
                            <label className="flex items-center gap-1">
                              <input
                                type="radio"
                                name={`section-${s.section_key}`}
                                checked={
                                  (sections[s.section_key] ?? s.choice) ===
                                  "add_outcome"
                                }
                                onChange={() =>
                                  setSections((cur) => ({
                                    ...cur,
                                    [s.section_key]: "add_outcome",
                                  }))
                                }
                              />
                              Add the suggested outcome
                            </label>
                          )}
                          <label className="flex items-center gap-1">
                            <input
                              type="radio"
                              name={`section-${s.section_key}`}
                              checked={
                                (sections[s.section_key] ?? s.choice) ===
                                "supporting_reading"
                              }
                              onChange={() =>
                                setSections((cur) => ({
                                  ...cur,
                                  [s.section_key]: "supporting_reading",
                                }))
                              }
                            />
                            Keep as supporting reading of the next step
                          </label>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </section>
            )}
          </div>
        )}
        {error && (
          <p
            role="alert"
            className="mb-4 px-4 py-2 rounded-xl bg-red-50 text-red-600 text-sm font-medium"
          >
            {error}
          </p>
        )}
        <div className="flex gap-3">
          <Button
            variant="outline"
            size="lg"
            className="flex-1"
            onClick={onClose}
            disabled={busy}
          >
            Cancel
          </Button>
          <Button
            size="lg"
            className="flex-1"
            onClick={() => void save()}
            loading={busy}
            disabled={!answered || busy}
          >
            Remove selected and continue
          </Button>
        </div>
      </motion.div>
    </AnimatePresence>
  );
}
