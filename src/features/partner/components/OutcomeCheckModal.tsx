"use client";

/**
 * The outcome check (backend `GET/POST /v1/sources/{id}/outcome-check`): the learning outcomes the partner chose, against
 * what the chapter's pages teach. What needs an answer comes first, each with one clearable choice; what was found is
 * folded away below. The confirm stays off until everything is answered (the chapter would otherwise keep waiting) and
 * says what will happen: GenEd re-reads the chapter with the answers, or goes straight on to writing questions. Nothing
 * is run again by the partner. The rules live in `utils/outcomeDecisions`.
 */
import { useEffect, useMemo, useState } from "react";
import { CheckCircle2, ChevronRight, ListChecks, X } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { asError } from "@/utils/errors";
import { sourcesService } from "../services/sourcesService";
import { usePartnerStore, type Subject } from "../store/usePartnerStore";
import type { OutcomeCheck, OutcomeCheckConcept } from "../types/sources";
import { StateChip } from "./StateMark";
import {
  NO_ANSWERS,
  decisionsOf,
  keepsAnOutcome,
  leftToDecide,
  notFoundAnswered,
  rereads,
  sectionChoice,
  topicChoice,
  type OutcomeAnswers,
} from "../utils/outcomeDecisions";

export { parsePages } from "../utils/outcomeDecisions";

interface OutcomeCheckModalProps {
  subject: Subject | null;
  onClose: () => void;
}

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const card = "rounded-2xl border border-[#1D6315]/10 bg-white px-4 py-3";
const heading = "text-[13px] font-black uppercase tracking-[0.12em] text-[#1D6315]/60";

export function OutcomeCheckModal({ subject, onClose }: OutcomeCheckModalProps) {
  const [busy, setBusy] = useState(false);
  return (
    <Modal
      open={!!subject}
      onClose={busy ? undefined : onClose}
      size="full"
      title="Outcome check"
      panelStyle={{ maxWidth: "min(780px, 100%)", background: "#F7F4EA" }}
    >
      {/* Keyed so each chapter starts from its own check, with nothing answered. */}
      {subject && <CheckBody key={subject.id} subject={subject} onClose={onClose} busy={busy} setBusy={setBusy} />}
    </Modal>
  );
}

function CheckBody({
  subject,
  onClose,
  busy,
  setBusy,
}: {
  subject: Subject;
  onClose: () => void;
  busy: boolean;
  setBusy: (b: boolean) => void;
}) {
  const confirm = usePartnerStore((s) => s.confirmOutcomeCheck);
  const [check, setCheck] = useState<OutcomeCheck | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [answers, setAnswers] = useState<OutcomeAnswers>(NO_ANSWERS);
  const [names, setNames] = useState<Map<string, string>>(new Map());
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    sourcesService
      .outcomeCheck(subject.id)
      .then((c) => {
        if (!live) return;
        setLoadError(null);
        setCheck(c);
      })
      .catch((err) => live && setLoadError(asError(err).message || "Couldn't load the outcome check."));
    return () => {
      live = false;
    };
  }, [subject.id, attempt]);

  // Outcome names, so a suggestion reads as what it is rather than a code. Without them the code is shown.
  useEffect(() => {
    let live = true;
    sourcesService
      .learningOutcomes(subject.board, subject.subject, subject.grade)
      .then((all) => live && setNames(new Map(all.map((o) => [o.code, o.name]))))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [subject.board, subject.subject, subject.grade]);

  const nameOf = (code: string, fallback?: string | null) => names.get(code) ?? fallback ?? code;
  const set = <K extends keyof OutcomeAnswers>(part: K, key: string, value: OutcomeAnswers[K][string]) =>
    setAnswers((a) => ({ ...a, [part]: { ...a[part], [key]: value } }));

  const left = check ? leftToDecide(check, answers) : null;
  const decisions = check ? decisionsOf(check, answers) : null;
  // The chapter's outcomes: its own list, plus every one the check reports on (found or not).
  const current = check
    ? [...new Set([...subject.lo_codes, ...check.found.map((f) => f.lo_code), ...check.not_found.map((n) => n.lo_code)])]
    : subject.lo_codes;
  const keeps = decisions ? keepsAnOutcome(decisions, current) : true;
  const willReread = check && decisions ? rereads(check, decisions, current) : false;

  // Topics grouped under the sections that hold only them; the others stand on their own.
  const grouped = useMemo(() => {
    if (!check) return { sections: [], loose: [] as OutcomeCheckConcept[] };
    const inSection = new Set(check.supporting_sections.flatMap((s) => s.concept_keys));
    return {
      sections: check.supporting_sections.map((s) => ({
        section: s,
        topics: check.also_taught.filter((t) => s.concept_keys.includes(t.key)),
      })),
      loose: check.also_taught.filter((t) => !inSection.has(t.key)),
    };
  }, [check]);

  const keepAllTaught = () => {
    if (!check) return;
    setAnswers((a) => {
      const topics = { ...a.topics };
      for (const t of check.also_taught) if (topicChoice(check, a, t.key) === null) topics[t.key] = "supporting";
      return { ...a, topics };
    });
  };
  const removeAllNotFound = () => {
    if (!check) return;
    setAnswers((a) => {
      const notFound = { ...a.notFound };
      for (const n of check.not_found) if (!notFoundAnswered(a, n.lo_code)) notFound[n.lo_code] = "remove";
      return { ...a, notFound };
    });
  };

  const save = async () => {
    if (!decisions || !left || left.total > 0 || !keeps) return;
    setBusy(true);
    setError(null);
    try {
      await confirm(subject.id, decisions);
      onClose();
    } catch (err) {
      setError(asError(err).message || "Couldn't save your answers. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const topicChoices = (t: OutcomeCheckConcept) => (
    <Choices
      name={`topic-${t.key}`}
      value={topicChoice(check!, answers, t.key)}
      options={[
        ...(t.suggested_lo_code
          ? [{ value: "add" as const, label: `Test it: add “${nameOf(t.suggested_lo_code)}”` }]
          : []),
        { value: "supporting" as const, label: "Teach it, don’t test it" },
      ]}
      onChange={(v) => set("topics", t.key, v)}
    />
  );

  const leftText = left
    ? left.total === 0
      ? null
      : [
          left.notFound && plural(left.notFound, "outcome"),
          left.topics && plural(left.topics, "topic"),
          left.sections && plural(left.sections, "section"),
        ]
          .filter(Boolean)
          .join(", ")
    : null;

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="flex shrink-0 items-start gap-3 border-b border-[#1D6315]/8 bg-white px-5 py-4 md:px-7 md:py-5">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-[#287624] text-white">
          <ListChecks size={20} aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[10px] font-black uppercase tracking-widest text-[#1D6315]/40">Outcome check</p>
          <div className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1">
            <h2 className="min-w-0 truncate text-lg font-black tracking-tight text-[#1D6315] md:text-xl">{subject.title}</h2>
            <StateChip subject={subject} />
          </div>
          <p className="mt-1 text-[12.5px] text-[#1D6315]/60">
            The learning outcomes you chose, against what these pages teach. Answer what&rsquo;s below and confirm:
            GenEd carries on by itself.
          </p>
        </div>
        <Button iconOnly variant="tertiary" aria-label="Close" onClick={onClose} disabled={busy}>
          <X size={18} />
        </Button>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 md:px-7">
        {loadError ? (
          <div role="alert" className="flex flex-col items-start gap-3 rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">
            {loadError}
            <Button size="sm" variant="outline" onClick={() => setAttempt((n) => n + 1)}>
              Try again
            </Button>
          </div>
        ) : !check ? (
          <div role="status" aria-label="Loading the outcome check" className="flex animate-pulse flex-col gap-3">
            {[0, 1, 2].map((i) => (
              <span key={i} className="h-20 rounded-2xl bg-white/80" />
            ))}
          </div>
        ) : (
          <div className="flex flex-col gap-6">
            {/* What the check found, in one line: what is asked first. */}
            <p className="flex flex-wrap items-center gap-1.5 text-[12px] font-bold">
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-emerald-700">
                <CheckCircle2 size={12} aria-hidden /> {plural(check.found.length, "outcome")} taught here
              </span>
              {check.not_found.length > 0 && (
                <span className="rounded-full bg-amber-100 px-2.5 py-1 text-amber-900">
                  {plural(check.not_found.length, "outcome")} not found
                </span>
              )}
              {check.also_taught.length > 0 && (
                <span className="rounded-full bg-[#1D6315]/6 px-2.5 py-1 text-[#1D6315]/75">
                  {plural(check.also_taught.length, "topic")} outside your outcomes
                </span>
              )}
            </p>

            {check.not_found.length > 0 && (
              <section aria-label="Not found in these pages" className="flex flex-col gap-2.5">
                <div className="flex flex-wrap items-end justify-between gap-2">
                  <div>
                    <h3 className={heading}>Not found in these pages</h3>
                    <p className="text-[12.5px] text-[#1D6315]/60">
                      Remove each from the chapter, or tell GenEd the pages where it is taught.
                    </p>
                  </div>
                  <Button size="sm" variant="outline" onClick={removeAllNotFound}>
                    Remove all not found
                  </Button>
                </div>
                <ul className="flex flex-col gap-2">
                  {check.not_found.map((n) => {
                    const choice = answers.notFound[n.lo_code] ?? null;
                    return (
                      <li key={n.lo_code} className={card} aria-label={nameOf(n.lo_code, n.name)}>
                        <OutcomeTitle name={nameOf(n.lo_code, n.name)} code={n.lo_code} />
                        <p className="mt-0.5 text-[12px] text-[#1D6315]/60">{n.reason}</p>
                        {n.still_not_found && (
                          <p className="mt-1 text-[12px] font-bold text-amber-800">
                            Still not found on page{n.kept_pages.length === 1 ? "" : "s"} {n.kept_pages.join(", ")}:
                            remove it, or name other pages.
                          </p>
                        )}
                        <Choices
                          name={`outcome-${n.lo_code}`}
                          value={choice}
                          options={[
                            { value: "remove" as const, label: "Remove from this chapter" },
                            { value: "keep" as const, label: "Keep: it’s taught on pages…" },
                          ]}
                          onChange={(v) => set("notFound", n.lo_code, v)}
                        />
                        {choice === "keep" && (
                          <label className="mt-2 flex flex-wrap items-center gap-2 text-[12px] text-[#1D6315]">
                            Pages
                            <input
                              type="text"
                              inputMode="numeric"
                              autoFocus
                              aria-label={`Pages that teach ${nameOf(n.lo_code, n.name)}`}
                              placeholder="3, 5"
                              className="w-32 rounded-lg border border-[#1D6315]/20 bg-white px-2.5 py-1.5 text-[13px] focus:border-[#287624] focus:outline-none focus:ring-2 focus:ring-[#287624]/15"
                              value={answers.pages[n.lo_code] ?? ""}
                              onChange={(e) => set("pages", n.lo_code, e.target.value)}
                            />
                            <span className="text-[#1D6315]/50">
                              This chapter is pages {subject.first_pdf_page}–{subject.last_pdf_page}.
                            </span>
                          </label>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </section>
            )}

            {check.also_taught.length > 0 && (
              <section aria-label="Taught here, outside your outcomes" className="flex flex-col gap-2.5">
                <div className="flex flex-wrap items-end justify-between gap-2">
                  <div>
                    <h3 className={heading}>Taught here, outside your outcomes</h3>
                    <p className="text-[12.5px] text-[#1D6315]/60">
                      Test a topic by adding its outcome, or teach it without a test.
                    </p>
                  </div>
                  <Button size="sm" variant="outline" onClick={keepAllTaught}>
                    Keep all as taught, not tested
                  </Button>
                </div>
                <ul className="flex flex-col gap-2">
                  {grouped.sections.map(({ section, topics }) => {
                    const canAdd = topics.find((t) => t.suggested_lo_code);
                    return (
                      <li key={section.section_key} className={card} aria-label={section.title}>
                        <p className="text-[14px] font-bold text-[#1D6315]">{section.title}</p>
                        <p className="text-[12px] text-[#1D6315]/55">
                          A section with only topics outside your outcomes.
                        </p>
                        <Choices
                          name={`section-${section.section_key}`}
                          value={sectionChoice(check, answers, section.section_key)}
                          options={[
                            ...(canAdd
                              ? [{ value: "add_outcome" as const, label: `Test it: add “${nameOf(canAdd.suggested_lo_code!)}”` }]
                              : []),
                            { value: "supporting_reading" as const, label: "Teach it as background reading" },
                          ]}
                          onChange={(v) => set("sections", section.section_key, v)}
                        />
                        {topics.length > 0 && (
                          <ul className="mt-3 flex flex-col gap-2 border-l-2 border-[#1D6315]/8 pl-3">
                            {topics.map((t) => (
                              <li key={t.key} aria-label={t.title}>
                                <p className="text-[13px] font-semibold text-[#1D6315]">{t.title}</p>
                                {topicChoices(t)}
                              </li>
                            ))}
                          </ul>
                        )}
                      </li>
                    );
                  })}
                  {grouped.loose.map((t) => (
                    <li key={t.key} className={card} aria-label={t.title}>
                      <p className="text-[14px] font-bold text-[#1D6315]">{t.title}</p>
                      {topicChoices(t)}
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {/* What was found needs nothing: folded below, open to see the page and quote behind each. */}
            {check.found.length > 0 && (
              <details className="group rounded-2xl border border-emerald-100 bg-white">
                <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 text-[13px] font-bold text-emerald-800 [&::-webkit-details-marker]:hidden">
                  <CheckCircle2 size={15} aria-hidden />
                  {plural(check.found.length, "of your outcomes is", "of your outcomes are")} taught in these pages
                  <ChevronRight size={15} aria-hidden className="ml-auto transition-transform group-open:rotate-90" />
                </summary>
                <ul aria-label="Found in these pages" className="flex flex-col gap-2 border-t border-emerald-100 px-4 py-3">
                  {check.found.map((f) => (
                    <li key={f.lo_code}>
                      <OutcomeTitle name={nameOf(f.lo_code, f.name)} code={f.lo_code} />
                      <p className="mt-0.5 text-[12px] text-[#1D6315]/65">
                        Page {f.page}: &ldquo;{f.quote}&rdquo;
                      </p>
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </div>
        )}
      </div>

      {/* Always in view: what is left, what confirming will do, and the buttons. */}
      <footer className="flex shrink-0 flex-col gap-2.5 border-t border-[#1D6315]/8 bg-white px-5 py-4 md:px-7">
        {check && (
          <p role="status" className="text-[12.5px] text-[#1D6315]/70">
            {leftText ? (
              <>
                <span className="font-black text-amber-800">{plural(left!.total, "answer")} left:</span> {leftText}.
              </>
            ) : !keeps ? (
              <span className="font-bold text-red-700">
                A chapter keeps at least one learning outcome: keep one, or add one.
              </span>
            ) : (
              <>
                <span className="inline-flex items-center gap-1 font-black text-emerald-700">
                  <CheckCircle2 size={13} aria-hidden /> All answered.
                </span>{" "}
                {willReread
                  ? "GenEd re-reads the pages with your answers, then carries on. Nothing to run."
                  : "GenEd goes straight on to writing the questions."}
              </>
            )}
          </p>
        )}
        {error && (
          <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-[12.5px] font-bold text-red-700">
            {error}
          </p>
        )}
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="outline" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button
            loading={busy}
            disabled={!check || !left || left.total > 0 || !keeps || busy}
            title={leftText ? `Answer ${leftText} first` : undefined}
            onClick={() => void save()}
          >
            {willReread ? "Confirm and re-read the chapter" : "Confirm and write questions"}
          </Button>
        </div>
      </footer>
    </div>
  );
}

function OutcomeTitle({ name, code }: { name: string; code: string }) {
  return (
    <>
      <p className="text-[14px] font-bold leading-snug text-[#1D6315]">{name}</p>
      {name !== code && <p className="text-[10.5px] font-bold tracking-wide text-[#1D6315]/40">{code}</p>}
    </>
  );
}

/**
 * One decision's options. A ticked option unticks when clicked again (or with Clear), so a choice made by mistake can
 * always be taken back: a plain radio can't be unticked, and a lone one can't be changed at all.
 */
function Choices<T extends string>({
  name,
  value,
  options,
  onChange,
}: {
  name: string;
  value: T | null;
  options: { value: T; label: string }[];
  onChange: (value: T | null) => void;
}) {
  return (
    <div role="radiogroup" className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[12.5px] text-[#1D6315]">
      {options.map((o) => (
        <label key={o.value} className="flex cursor-pointer items-center gap-1.5">
          <input
            type="radio"
            name={name}
            className="accent-[#287624]"
            checked={value === o.value}
            onChange={() => onChange(o.value)}
            // A click on the ticked option (or Space on it) unticks it: a radio's change event never fires for that.
            onClick={() => {
              if (value === o.value) onChange(null);
            }}
          />
          {o.label}
        </label>
      ))}
      {value && (
        <Button
          size="sm"
          variant="tertiary"
          className="!h-auto !px-1 !py-0 text-[#1D6315]/60 underline underline-offset-2"
          onClick={() => onChange(null)}
        >
          Clear
        </Button>
      )}
    </div>
  );
}
