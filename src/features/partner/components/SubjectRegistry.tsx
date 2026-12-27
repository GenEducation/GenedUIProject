"use client";

import React, { useMemo, useRef, useEffect, useState } from "react";
import {
  Plus,
  Sparkles,
  Search,
  SlidersHorizontal,
  X,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Images,
  RotateCw,
  Square,
  AlertCircle,
  FileText,
  Route,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import {
  usePartnerStore,
  SubjectFilters,
  type Subject,
} from "../store/usePartnerStore";
import { DeleteConfirmationModal } from "./DeleteConfirmationModal";
import { Skeleton } from "./Skeleton";
import { IngestedPdfViewer } from "./IngestedPdfViewer";
import { Select } from "@/components/ui/Select";
import { Button } from "@/components/ui/Button";
import { asError } from "@/utils/errors";
import {
  resolveTaxonomyBoard,
  useTaxonomySubjects,
} from "@/features/subjects/subjectCatalog";
import { useVisualsIndex } from "../hooks/useVisualsIndex";
import { useRedrawSummary } from "../hooks/useRedrawSummary";
import { VisualsModal, type Tab as VisualsTab } from "./visuals/VisualsModal";
import { SourceReportModal } from "./SourceReportModal";
import { SourceQuestionsModal } from "./SourceQuestionsModal";
import { SourceReleaseModal } from "./SourceReleaseModal";
import { SourceAuthoringModal } from "./SourceAuthoringModal";
import { IngestionPathPanel } from "./IngestionPathPanel";
import { ChapterPrimaryAction, PartnerStatus } from "./PartnerStatus";
import { STATE_MARK, StateIcon, chapterState, countLabel, orderForAttention, stateCounts, type ChapterState } from "./StateMark";
import { useMediaQuery } from "@/features/admin/components/ui/useMediaQuery";
import { ChapterMenu } from "./RegenerateMenu";
import { deleteBlockedReason } from "../types/sources";
import { isEffectivelyWorking, pollIntervalMs } from "../utils/partnerLifecycle";
import { LessonReviewModal } from "./LessonReviewModal";
import { ChapterCorrectionModal } from "./ChapterCorrectionModal";
import { OutcomesCorrectionModal } from "./OutcomesCorrectionModal";
import { LiveChapterCorrectionModal } from "./LiveChapterCorrectionModal";
import { OutcomeCheckModal } from "./OutcomeCheckModal";

interface SubjectRegistryProps {
  /** Open the upload form; with a chapter, prefilled from it (the next step after a run that needs a new upload). */
  onUploadClick: (prefill?: Subject) => void;
}

/** Retrying a failed read, with nothing else moving. */
const WORKING_FALLBACK_MS = 10_000;
/** "just now", "12 s ago", "3 min ago": when the list was last read. */
function updatedAgo(now: number, at: number): string {
  const s = Math.max(0, Math.round((now - at) / 1000));
  if (s < 5) return "just now";
  if (s < 60) return `${s} s ago`;
  return `${Math.round(s / 60)} min ago`;
}

/** How long Undo stays offered after Stop. */
export const STOP_UNDO_MS = 8_000;

const inputClass =
  "w-full px-3 py-2 bg-[#F7F4EA] border border-[#1D6315]/10 focus:border-[#1D6315]/40 rounded-xl text-xs font-bold text-[#1D6315] outline-none placeholder:text-[#1D6315]/30";

const labelClass =
  "text-[10px] font-black text-[#1D6315]/50 uppercase tracking-widest mb-1 block";

export function SubjectRegistry({ onUploadClick }: SubjectRegistryProps) {
  const subjects = usePartnerStore((state) => state.subjects);
  const isSubjectsLoading = usePartnerStore((state) => state.isSubjectsLoading);
  const fetchSubjects = usePartnerStore((state) => state.fetchSubjects);
  const subjectsError = usePartnerStore((state) => state.subjectsError);
  const subjectsFailures = usePartnerStore((state) => state.subjectsFailures);
  const removeSubject = usePartnerStore((state) => state.removeSubject);
  const stopIngestion = usePartnerStore((state) => state.stopIngestion);
  const decideExcludedPages = usePartnerStore(
    (state) => state.decideExcludedPages,
  );
  const startIngestion = usePartnerStore((state) => state.startIngestion);
  const openIngestedPdf = usePartnerStore((state) => state.openIngestedPdf);
  const setSubjectFilters = usePartnerStore((state) => state.setSubjectFilters);
  const setSubjectOffset = usePartnerStore((state) => state.setSubjectOffset);
  const subjectFilters = usePartnerStore((state) => state.subjectFilters);
  const subjectPagination = usePartnerStore((state) => state.subjectPagination);

  const undoLessonChanges = usePartnerStore((state) => state.undoLessonChanges);
  const [deleteFor, setDeleteFor] = React.useState<Subject | null>(null);
  const [isDeleting, setIsDeleting] = React.useState(false);
  const [deleteError, setDeleteError] = React.useState<string | null>(null);
  const [showFilters, setShowFilters] = useState(false);
  const [visualsFor, setVisualsFor] = useState<Subject | null>(null);
  // The tab the visuals popup opens on: "redraws" from the ready notice or the release review; null picks by counts.
  const [visualsTab, setVisualsTab] = useState<VisualsTab | null>(null);
  const [reportFor, setReportFor] = useState<Subject | null>(null);
  const [questionsFor, setQuestionsFor] = useState<Subject | null>(null);
  const [authoringFor, setAuthoringFor] = useState<Subject | null>(null);
  const [authoringStep, setAuthoringStep] = useState<string | null>(null);
  const [correctionFor, setCorrectionFor] = useState<Subject | null>(null);
  const [outcomesFor, setOutcomesFor] = useState<Subject | null>(null);
  const [liveCorrectionFor, setLiveCorrectionFor] = useState<Subject | null>(
    null,
  );
  const [outcomeCheckFor, setOutcomeCheckFor] = useState<Subject | null>(null);
  const [releaseFor, setReleaseFor] = useState<Subject | null>(null);
  const [lessonFor, setLessonFor] = useState<Subject | null>(null);
  const [pathOpen, setPathOpen] = useState<ReadonlySet<string>>(new Set());
  const togglePath = (id: string) =>
    setPathOpen((open) => {
      const next = new Set(open);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  // The chapter just uploaded: opened, scrolled to and marked for a few seconds, so its start is seen.
  const justUploadedId = usePartnerStore((state) => state.justUploadedId);
  const clearJustUploaded = usePartnerStore((state) => state.clearJustUploaded);
  const [freshId, setFreshId] = useState<string | null>(null);
  useEffect(() => {
    if (!justUploadedId || !subjects.some((s) => s.id === justUploadedId))
      return;
    const id = justUploadedId;
    clearJustUploaded();
    if (!subjects.find((s) => s.id === id)?.lesson_status)
      setPathOpen((open) => new Set(open).add(id));
    setFreshId(id);
    requestAnimationFrame(() =>
      document
        .querySelector(`[data-source-row="${CSS.escape(id)}"]`)
        ?.scrollIntoView?.({ behavior: "smooth", block: "center" }),
    );
    const timer = setTimeout(() => setFreshId(null), 4000);
    return () => clearTimeout(timer);
  }, [justUploadedId, subjects, clearJustUploaded]);
  const [actionError, setActionError] = useState<string | null>(null);
  /** The chapter just stopped: a few seconds to take it back, so one click is never a mistake that sticks. */
  const [justStopped, setJustStopped] = useState<Subject | null>(null);
  useEffect(() => {
    if (!justStopped) return;
    const t = setTimeout(() => setJustStopped(null), STOP_UNDO_MS);
    return () => clearTimeout(t);
  }, [justStopped]);
  const uploadNotice = usePartnerStore((state) => state.uploadNotice);

  const clearUploadNotice = usePartnerStore((state) => state.clearUploadNotice);
  const [busyId, setBusyId] = useState<string | null>(null);
  const visualsIndex = useVisualsIndex(subjects);
  const redrawSummary = useRedrawSummary(subjects);
  const openRedraws = (subject: Subject) => {
    redrawSummary.dismissReady(subject.source_id);
    // A lesson's pictures are reviewed inside the lesson.
    if (subject.lesson_status) return setLessonFor(subject);
    setVisualsTab("redraws");
    setVisualsFor(subject);
  };
  const readyNotices = redrawSummary.justReady
    .map((id) => subjects.find((s) => s.source_id === id))
    .filter((s): s is Subject => !!s);
  const subjectNames = [
    ...new Set(useTaxonomySubjects(resolveTaxonomyBoard()).map((s) => s.name)),
  ];

  // Local draft state for filter inputs — committed on Apply
  const [draft, setDraft] = useState<SubjectFilters>({});

  useEffect(() => {
    fetchSubjects();
  }, [fetchSubjects]);

  // Working and GenEd-problem chapters move on their own, so the list re-reads itself (the contract's pace: 4 s for
  // Working, backing off to 15 s after 2 min; a slow look for a GenEd problem). A chapter that needs the partner,
  // is ready or is live does not change by itself: those refetch after every action and when the tab regains focus.
  const anyWorking = subjects.some(
    (s) => isEffectivelyWorking(s) || s.lesson_status === "published_changes_preparing",
  );
  const anyProblem = subjects.some((s) => s.partner_state === "gened_problem");
  /** A phone: one layout chosen here rather than two rendered and one hidden, so nothing is read out twice. */
  const phone = useMediaQuery("(max-width: 639px)", false);
  // Only a chapter changing state is said aloud, once: not every percent of a working one.
  const lastStates = useRef<Map<string, ChapterState> | null>(null);
  const [announcement, setAnnouncement] = useState("");
  useEffect(() => {
    const next = new Map(subjects.map((x) => [x.id, chapterState(x)] as const));
    const before = lastStates.current;
    lastStates.current = next;
    if (!before) return;
    const changed = subjects.filter((x) => before.has(x.id) && before.get(x.id) !== next.get(x.id));
    if (changed.length)
      setAnnouncement(changed.map((x) => `${x.title}: ${STATE_MARK[next.get(x.id)!]?.label ?? ""}`).join(". "));
  }, [subjects]);

  // Within the page, what waits on the partner comes first (see `orderForAttention`).
  const ordered = useMemo(() => orderForAttention(subjects), [subjects]);
  const counts = useMemo(() => stateCounts(subjects), [subjects]);
  // When the list was last read, said while it re-reads itself, so the automatic refresh is visible.
  const [updatedAt, setUpdatedAt] = useState(() => Date.now());
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    setUpdatedAt(Date.now());
  }, [subjects]);
  useEffect(() => {
    if (!anyWorking && !anyProblem) return;
    const t = setInterval(() => setNow(Date.now()), 5_000);
    return () => clearInterval(t);
  }, [anyWorking, anyProblem]);
  // While reads fail, keep retrying even with nothing moving, so the banner clears once Zoovi answers again.
  const retrying = subjectsError !== null;
  useEffect(() => {
    if (!anyWorking && !anyProblem && !retrying) return;
    const watchStarted = Date.now();
    let timer: ReturnType<typeof setTimeout>;
    const next = () => {
      const wait =
        (anyWorking || anyProblem
          ? pollIntervalMs(
              anyWorking ? "working" : "gened_problem",
              Date.now() - watchStarted,
            )
          : null) ?? WORKING_FALLBACK_MS;
      timer = setTimeout(() => {
        // A hidden tab skips its tick; the next visible one catches up.
        if (typeof document === "undefined" || !document.hidden)
          void fetchSubjects({ background: true });
        next();
      }, wait);
    };
    next();
    return () => clearTimeout(timer);
  }, [anyWorking, anyProblem, retrying, fetchSubjects]);
  useEffect(() => {
    const onFocus = () => void fetchSubjects({ background: true });
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [fetchSubjects]);

  /** Start or stop a run, showing the server's reason when it doesn't fit (409). */
  const runAction = async (
    subject: Subject,
    action: (id: string) => Promise<void>,
  ) => {
    setBusyId(subject.id);
    setActionError(null);
    try {
      await action(subject.id);
    } catch (err) {
      setActionError(
        asError(err).message || "That didn't work. Please try again.",
      );
      void fetchSubjects();
    } finally {
      setBusyId(null);
    }
  };

  /** One `partner_actions` button: open its screen, or call its endpoint. 409 means the chapter moved on: refetch. */
  const handleAction = (subject: Subject, code: string) => {
    switch (code) {
      case "undo_changes":
        return void runAction(subject, undoLessonChanges);
      case "review_lesson":
        return setLessonFor(subject);
      case "approve_questions":
        return setAuthoringFor(subject);
      case "outcome_check":
        return setOutcomeCheckFor(subject);
      case "review_pictures":
      case "publish":
        return setReleaseFor(subject);
      case "upload_clearer_pdf":
      case "upload_again":
        return onUploadClick(subject);
      case "fix_chapter_details":
      case "fix_edition_label":
        return setCorrectionFor(subject);
      case "fix_outcomes":
        return setOutcomesFor(subject);
      case "answer_questions":
        return setQuestionsFor(subject);
      case "start":
      case "resume":
        return void runAction(subject, startIngestion);
      default:
        // A code this build does not know: show the latest state, which says what is needed.
        return void runAction(subject, async () => fetchSubjects());
    }
  };

  /** Stop a working chapter. A chapter that moved on (409) says so plainly. */
  const stopChapter = async (subject: Subject) => {
    setBusyId(subject.id);
    setActionError(null);
    try {
      await stopIngestion(subject.id);
      setJustStopped(subject);
    } catch (err) {
      const status = asError(err).status;
      setActionError(
        status === 409
          ? "This chapter has already moved on."
          : "Couldn't stop the chapter. Please try again.",
      );
      void fetchSubjects();
    } finally {
      setBusyId(null);
    }
  };

  // Re-fetch whenever offset changes (pagination)
  useEffect(() => {
    fetchSubjects();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subjectPagination.offset]);

  const handleApply = () => {
    setSubjectFilters(draft);
    // fetchSubjects reads from store, so wait for state flush via useEffect
  };

  // Trigger fetch after filters change in store
  useEffect(() => {
    fetchSubjects();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subjectFilters]);

  const handleClear = () => {
    setDraft({});
    setSubjectFilters({});
  };

  const handleDelete = async () => {
    if (!deleteFor) return;
    setIsDeleting(true);
    setDeleteError(null);
    try {
      await removeSubject(deleteFor.id);
      setDeleteFor(null);
    } catch (err) {
      // The server says why (a 409 names the chapter's state); the list may have moved on meanwhile.
      const status = asError(err).status;
      setDeleteError(
        status === 404
          ? "This chapter is already gone."
          : status === 409
            ? asError(err).message ||
              "This chapter can't be deleted right now."
            : asError(err).message || "Couldn't delete. Please try again.",
      );
      void fetchSubjects();
    } finally {
      setIsDeleting(false);
    }
  };

  const { total_count, limit, offset } = subjectPagination;
  const hasFilters = Object.values(subjectFilters).some(
    (v) => v != null && v !== "",
  );
  const totalPages = Math.ceil(total_count / limit);
  const currentPage = Math.floor(offset / limit) + 1;

  const handlePrev = () => {
    if (offset > 0) setSubjectOffset(Math.max(0, offset - limit));
  };

  const handleNext = () => {
    if (offset + limit < total_count) setSubjectOffset(offset + limit);
  };

  return (
    <div className="flex-1 px-4 md:px-12 pt-8 md:pt-12 pb-8 bg-white flex flex-col min-h-0 overflow-hidden">
      {/* Actions Section */}
      <div className="flex items-center justify-between gap-3 mb-4 md:mb-5">
        <button
          onClick={() => setShowFilters((v) => !v)}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl border text-xs font-bold transition-all ${
            showFilters || hasFilters
              ? "bg-[#287624] text-white border-[#1D6315]"
              : "bg-white text-[#1D6315]/60 border-[#1D6315]/10 hover:border-[#1D6315]/30"
          }`}
        >
          <SlidersHorizontal size={14} />
          Filters
          {hasFilters && (
            <span className="bg-white/20 text-white text-[9px] font-black px-1.5 py-0.5 rounded-full">
              ON
            </span>
          )}
        </button>

        <button
          onClick={() => onUploadClick()}
          className="flex shrink-0 items-center justify-center gap-2 sm:gap-3 px-4 sm:px-6 py-2.5 sm:py-3 whitespace-nowrap bg-[#287624] text-white rounded-2xl hover:bg-[#287624]/90 transition-all shadow-[0_8px_30px_rgba(29,99,21,0.2)] group"
        >
          <div className="bg-white/10 p-1 rounded-lg">
            <Plus size={18} />
          </div>
          <span className="text-sm font-bold tracking-tight">
            Upload<span className="hidden sm:inline"> chapter</span>
          </span>
        </button>
      </div>

      {/* Filter Bar */}
      <AnimatePresence>
        {showFilters && (
          <motion.div
            initial={{ opacity: 0, height: 0, marginBottom: 0 }}
            animate={{ opacity: 1, height: "auto", marginBottom: 16 }}
            exit={{ opacity: 0, height: 0, marginBottom: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            {/* A form, so Enter in any field (a dropdown included) applies the filters. */}
            <form
              aria-label="Filters"
              className="bg-[#FCFBF6] border border-[#1D6315]/5 rounded-[1.5rem] p-5"
              onSubmit={(e) => {
                e.preventDefault();
                handleApply();
              }}
            >
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3 mb-4">
                {/* Search */}
                <div className="lg:col-span-2">
                  <label className={labelClass}>Search</label>
                  <div className="relative">
                    <Search
                      size={12}
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-[#1D6315]/30"
                    />
                    <input
                      type="text"
                      placeholder="Book or chapter title..."
                      value={draft.search ?? ""}
                      onChange={(e) =>
                        setDraft((d) => ({
                          ...d,
                          search: e.target.value || undefined,
                        }))
                      }
                      className={`${inputClass} pl-8`}
                    />
                  </div>
                </div>

                {/* Subject */}
                <div>
                  <label className={labelClass}>Subject</label>
                  <Select
                    aria-label="Subject"
                    value={draft.subject ?? ""}
                    onChange={(v) =>
                      setDraft((d) => ({ ...d, subject: v || undefined }))
                    }
                    options={[
                      { value: "", label: "All Subjects" },
                      ...subjectNames.map((name) => ({
                        value: name,
                        label: name,
                      })),
                    ]}
                  />
                </div>

                {/* Grade */}
                <div>
                  <label className={labelClass}>Grade</label>
                  <input
                    type="number"
                    placeholder="e.g. 4"
                    min={1}
                    max={12}
                    value={draft.grade ?? ""}
                    onChange={(e) =>
                      setDraft((d) => ({
                        ...d,
                        grade: e.target.value ? Number(e.target.value) : null,
                      }))
                    }
                    className={inputClass}
                  />
                </div>
              </div>

              <div className="flex items-center gap-2 justify-end">
                <button
                  type="button"
                  onClick={handleClear}
                  className="flex items-center gap-1.5 px-4 py-2 text-[#1D6315]/50 hover:text-[#1D6315] text-xs font-bold transition-colors"
                >
                  <X size={12} />
                  Clear
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-[#287624] text-white text-xs font-bold rounded-xl hover:bg-[#287624]/90 transition-all"
                >
                  Apply Filters
                </button>
              </div>
            </form>
          </motion.div>
        )}
      </AnimatePresence>

      {subjectsError && (
        <div
          role="status"
          className="mb-3 flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-50 border border-amber-200 text-xs font-bold text-amber-800"
        >
          <AlertCircle size={14} className="shrink-0" aria-hidden />
          <span className="flex-1">
            Can&apos;t reach Zoovi, retrying
            {subjectsFailures > 1 ? ` (${subjectsFailures} tries)` : ""}
          </span>
        </div>
      )}

      {uploadNotice && (
        <div
          role="status"
          className="mb-3 flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-50 border border-amber-200 text-xs font-bold text-amber-800"
        >
          <AlertCircle size={14} className="shrink-0" aria-hidden />
          <span className="flex-1">{uploadNotice}</span>
          <Button
            iconOnly
            size="sm"
            variant="tertiary"
            aria-label="Dismiss"
            onClick={clearUploadNotice}
          >
            <X size={14} />
          </Button>
        </div>
      )}

      {readyNotices.map((subject) => {
        const ready = redrawSummary.summaryFor(subject)?.redraws.ready ?? 0;
        return (
          <div
            key={subject.source_id}
            role="status"
            className="mb-3 flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800"
          >
            <Sparkles size={14} className="shrink-0" aria-hidden />
            <span className="flex-1">
              All redraws for {subject.title} are done: {ready} ready to review.
            </span>
            <Button
              size="sm"
              variant="tertiary"
              onClick={() => openRedraws(subject)}
            >
              Review them
            </Button>
            <Button
              iconOnly
              size="sm"
              variant="tertiary"
              aria-label="Dismiss"
              onClick={() => redrawSummary.dismissReady(subject.source_id)}
            >
              <X size={14} />
            </Button>
          </div>
        );
      })}

      <p className="sr-only" aria-live="polite">
        {announcement}
      </p>

      {justStopped && (
        <div
          role="status"
          className="mb-3 flex flex-wrap items-center gap-2 rounded-xl border border-[#1D6315]/10 bg-white px-4 py-2.5 text-xs text-[#1D6315] shadow-[0_8px_24px_-16px_rgba(29,99,21,0.4)]"
        >
          <Square size={13} className="shrink-0 text-[#1D6315]/60" aria-hidden />
          <span className="min-w-0 flex-1">
            <span className="font-bold">Stopped &ldquo;{justStopped.title}&rdquo;.</span> Your work is saved.
          </span>
          <Button
            size="sm"
            variant="secondary"
            loading={busyId === justStopped.id}
            onClick={() => {
              const subject = justStopped;
              setJustStopped(null);
              // Undo is the chapter's own Continue: it carries on where it stopped.
              void runAction(subject, startIngestion);
            }}
          >
            Undo
          </Button>
          <Button iconOnly size="sm" variant="tertiary" aria-label="Dismiss" onClick={() => setJustStopped(null)}>
            <X size={14} />
          </Button>
        </div>
      )}

      {actionError && (
        <div
          role="alert"
          className="mb-3 flex items-center gap-2 px-4 py-2.5 rounded-xl bg-red-50 border border-red-200 text-xs font-bold text-red-700"
        >
          <AlertCircle size={14} className="shrink-0" aria-hidden />
          <span className="flex-1">{actionError}</span>
          <Button
            iconOnly
            size="sm"
            variant="tertiary"
            aria-label="Dismiss"
            onClick={() => setActionError(null)}
          >
            <X size={14} />
          </Button>
        </div>
      )}

      {/* Registry List */}
      <div className="flex-1 flex flex-col bg-[#FCFBF6] rounded-[2rem] md:rounded-[2.5rem] p-3 md:p-4 border border-gray-100/50 shadow-[0_8px_40px_rgba(0,0,0,0.02)] min-h-0 overflow-hidden">
        <div className="flex-1 overflow-y-auto scrollbar-hide pr-1 md:pr-2">
          {/* Where the list stands at a glance, said once for the whole list rather than under every row. With more than
          one page the counts say they are for this page: the server can't count by state yet. */}
          {counts.length > 0 && (
            <div className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 px-1 text-[11.5px] text-[#1D6315]/60">
              <ul aria-label="Chapters by state" className="flex flex-wrap items-center gap-1.5">
                {total_count > subjects.length && (
                  <li className="font-bold text-[#1D6315]/50">On this page:</li>
                )}
                {counts.map(({ state, count }) => (
                  <li
                    key={state}
                    data-chapter-state={state}
                    className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-bold ${STATE_MARK[state].chip}`}
                  >
                    <StateIcon state={state} size={11} className="!text-current" />
                    {countLabel(state, count)}
                  </li>
                ))}
              </ul>
              <span className="flex-1" />
              {(anyWorking || anyProblem) && (
                <span className="inline-flex items-center gap-1">
                  {anyWorking && "Working chapters keep going if you leave this page · "}
                  Updated {updatedAgo(now, updatedAt)}
                </span>
              )}
            </div>
          )}
          <div className="space-y-2 md:space-y-3">
            {isSubjectsLoading &&
              subjects.length === 0 &&
              Array.from({ length: 5 }).map((_, i) => (
                <div
                  key={`skel-${i}`}
                  className="flex items-center justify-between p-3 md:p-4 bg-white rounded-xl md:rounded-2xl"
                >
                  <div className="flex-1 flex items-center gap-3 md:gap-4">
                    <div className="flex flex-col gap-1.5 w-[280px] md:w-[320px]">
                      <Skeleton className="h-5 w-40" />
                      <Skeleton className="h-3 w-20" />
                    </div>
                    <Skeleton className="hidden sm:block h-7 w-24 rounded-xl" />
                  </div>
                  <div className="flex items-center gap-4">
                    <Skeleton className="h-5 w-20 rounded-full" />
                    <Skeleton className="h-8 w-8 rounded-xl" />
                  </div>
                </div>
              ))}
            {ordered.map((subject, i) => {
              const visualCounts = visualsIndex.countsFor(subject);
              const hasVisuals =
                // A lesson's pictures are reviewed inside the lesson.
                !subject.lesson_status &&
                !!visualCounts &&
                visualCounts.pending +
                  visualCounts.accepted +
                  visualCounts.rejected >
                  0;
              const pendingVisuals = visualCounts?.pending ?? 0;
              const redrawTally = redrawSummary.summaryFor(subject)?.redraws;
              const redrawsRunning = redrawTally
                ? redrawTally.queued + redrawTally.drawing
                : 0;
              const busy = busyId === subject.id;
              const showPath = pathOpen.has(subject.id);

              return (
                <React.Fragment key={subject.id}>
                  <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.05 }}
                    onClick={() => openIngestedPdf(subject)}
                    data-source-row={subject.id}
                    className={`@container/row group relative flex items-center justify-between p-3 md:p-4 bg-white rounded-xl md:rounded-2xl border ${freshId === subject.id ? "border-[#287624]/40 ring-4 ring-[#287624]/10" : "border-transparent"} hover:border-[#1D6315]/5 hover:shadow-[0_8px_30px_rgba(0,0,0,0.03)] transition-all overflow-hidden cursor-pointer`}
                  >
                    <div className="flex-1 flex items-center gap-3 md:gap-4 min-w-0">
                      {/* Left Side Highlight bar */}
                      <div className="absolute left-0 top-1/4 bottom-1/4 w-1 bg-[#287624] opacity-0 group-hover:opacity-100 transition-opacity rounded-r-full" />

                      {/* Chapter Details */}
                      <div className="flex-1 flex flex-col min-w-0">
                        {/* Laid out by the row's own width, not the window's (the sidebar takes a share of it): one line when
                        wide; the title beside its actions over the run when medium; stacked when narrow. */}
                        <div className="grid w-full items-center gap-x-5 gap-y-3 pr-1 md:pr-3 grid-cols-1 [grid-template-areas:'title'_'status'_'actions'] @[600px]/row:grid-cols-[minmax(0,1fr)_auto] @[600px]/row:[grid-template-areas:'title_actions'_'status_status'] @[1040px]/row:grid-cols-[minmax(240px,320px)_minmax(0,1fr)_auto] @[1040px]/row:[grid-template-areas:'title_status_actions']">
                          {/* Chapter, book & grade */}
                          <div className="flex flex-col gap-0.5 group-hover:translate-x-1 transition-transform min-w-0 [grid-area:title]">
                            <h3 className="text-base md:text-lg font-bold text-[#1D6315] tracking-tight truncate">
                              {/* The row opens the chapter's PDF on a click; the title is the same thing for the keyboard. */}
                              {/* eslint-disable-next-line no-restricted-syntax -- the chapter's title as a link to its PDF, not an action button */}
                              <button
                                type="button"
                                title="Open the chapter's PDF"
                                className="max-w-full truncate text-left decoration-[#1D6315]/30 underline-offset-4 hover:underline focus-visible:rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#287624]"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openIngestedPdf(subject);
                                }}
                              >
                                {subject.title}
                              </button>
                            </h3>
                            <p className="text-[11px] lg:text-[12px] font-bold leading-snug text-[#1D6315]/50 ml-[2px] uppercase tracking-wider line-clamp-2">
                              {subject.book_title} · Ch{" "}
                              {subject.chapter_ordinal} · Grade {subject.grade} · {subject.subject}
                            </p>
                            {!phone && !subject.lesson_status && (
                            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                                <Button
                                  size="sm"
                                  variant="outline"
                                  pill
                                  aria-expanded={showPath}
                                  aria-controls={`path-${subject.id}`}
                                  leadingIcon={<Route size={14} aria-hidden />}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    togglePath(subject.id);
                                  }}
                                >
                                  {showPath ? "Hide progress" : "Progress"}
                                  <ChevronDown
                                    size={14}
                                    aria-hidden
                                    className={`transition-transform ${showPath ? "rotate-180" : ""}`}
                                  />
                                </Button>
                                {subject.has_report && (
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    pill
                                    leadingIcon={
                                      <FileText size={14} aria-hidden />
                                    }
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setReportFor(subject);
                                    }}
                                  >
                                    Report
                                  </Button>
                                )}
                              </div>
                            )}
                          </div>

                          {/* Where the chapter stands, in words; what to press is always in the actions column. */}
                          <div className="flex min-w-0 flex-col gap-1.5 [grid-area:status]">
                            <PartnerStatus subject={subject} onAction={(code) => handleAction(subject, code)} />
                          </div>

                          {/* Actions (on one line, one minimum width, so every row's status starts at the same place; they wrap
                          rather than overflow when the row is narrow) */}
                          <div className="flex flex-wrap items-center justify-start gap-2 [grid-area:actions] @[600px]/row:justify-end @[600px]/row:flex-nowrap @[1040px]/row:min-w-[220px] max-sm:flex-nowrap">
                            <ChapterPrimaryAction
                              fill={phone}
                              subject={subject}
                              busy={busy}
                              onAction={(code) => handleAction(subject, code)}
                              onDecidePages={(decision) =>
                                void runAction(subject, (id) => decideExcludedPages(id, decision))
                              }
                              onStop={() => void stopChapter(subject)}
                              onCorrect={() => setLiveCorrectionFor(subject)}
                            />
                            {/* On a phone the run details and report sit here as icons, so the row needs no line of its own for them. */}
                            {phone && !subject.lesson_status && (
                              <>
                                <Button
                                  iconOnly
                                  variant="outline"
                                  aria-label={showPath ? "Hide progress" : "Progress"}
                                  aria-expanded={showPath}
                                  aria-controls={`path-${subject.id}`}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    togglePath(subject.id);
                                  }}
                                >
                                  <Route size={18} />
                                </Button>
                                {subject.has_report && (
                                  <Button
                                    iconOnly
                                    variant="outline"
                                    aria-label="Report"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setReportFor(subject);
                                    }}
                                  >
                                    <FileText size={18} />
                                  </Button>
                                )}
                              </>
                            )}
                            {/* The chapter's teaching visuals: how many wait for review, and redraws still drawing. */}
                            {hasVisuals && (
                              <span className="relative inline-flex">
                                <Button
                                  iconOnly
                                  variant="outline"
                                  aria-label={
                                    pendingVisuals > 0
                                      ? `Review visuals (${pendingVisuals} to review)`
                                      : "Review visuals"
                                  }
                                  title={
                                    pendingVisuals > 0
                                      ? `Teaching visuals: ${pendingVisuals} to review`
                                      : "Teaching visuals"
                                  }
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setVisualsFor(subject);
                                  }}
                                >
                                  <Images size={19} />
                                </Button>
                                {pendingVisuals > 0 && (
                                  <span
                                    aria-hidden
                                    className="pointer-events-none absolute -top-1.5 -right-1.5 min-w-[18px] rounded-full bg-red-500 px-1.5 py-0.5 text-center text-[8px] font-black text-white"
                                  >
                                    {pendingVisuals}
                                    {visualsIndex.pendingMayBeMore(subject) ? "+" : ""}
                                  </span>
                                )}
                                {redrawsRunning > 0 && (
                                  <span
                                    title={`${redrawsRunning} redraw${redrawsRunning === 1 ? "" : "s"} still drawing`}
                                    className="pointer-events-none absolute -bottom-1.5 -right-1.5 inline-flex min-w-[18px] items-center gap-0.5 rounded-full bg-[#287624] px-1.5 py-0.5 text-center text-[8px] font-black tabular-nums text-white"
                                  >
                                    <RotateCw size={7} className="animate-spin" aria-hidden />
                                    {redrawsRunning}
                                    <span className="sr-only"> redraws still drawing</span>
                                  </span>
                                )}
                              </span>
                            )}

                            {/* Everything else, deleting included, behind ⋯: never a red button beside the main one. */}
                            <ChapterMenu
                              subject={subject}
                              deleteBlocked={deleteBlockedReason(subject)}
                              onDelete={() => {
                                setDeleteError(null);
                                setDeleteFor(subject);
                              }}
                              onDone={() => void fetchSubjects()}
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                  {/* Opens and closes as one smooth height change, so the rows below glide instead of jumping. */}
                  <AnimatePresence initial={false}>
                    {showPath && (
                      <motion.div
                        key="path"
                        id={`path-${subject.id}`}
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.24, ease: [0.2, 0.7, 0.2, 1] }}
                        className="overflow-hidden"
                      >
                        <IngestionPathPanel
                          subject={subject}
                          onOpenReport={() => setReportFor(subject)}
                        />
                      </motion.div>
                    )}
                  </AnimatePresence>
                </React.Fragment>
              );
            })}
          </div>
        </div>

        {/* Pagination */}
        {total_count > 0 && (
          <div className="flex items-center justify-between pt-3 mt-2 border-t border-[#1D6315]/5">
            <span className="text-[11px] font-bold text-[#1D6315]/40">
              {offset + 1}–{Math.min(offset + limit, total_count)} of{" "}
              {total_count}
            </span>
            <div className="flex items-center gap-1">
              <Button
                iconOnly
                size="sm"
                variant="tertiary"
                aria-label="Previous page"
                onClick={handlePrev}
                disabled={offset === 0}
              >
                <ChevronLeft size={16} />
              </Button>
              <span className="text-[11px] font-bold text-[#1D6315]/60 px-2">
                {currentPage} / {totalPages}
              </span>
              <Button
                iconOnly
                size="sm"
                variant="tertiary"
                aria-label="Next page"
                onClick={handleNext}
                disabled={offset + limit >= total_count}
              >
                <ChevronRight size={16} />
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Delete Confirmation Modal */}
      <DeleteConfirmationModal
        isOpen={!!deleteFor}
        onClose={() => {
          setDeleteFor(null);
          setDeleteError(null);
        }}
        onConfirm={handleDelete}
        title="Delete this chapter?"
        message={`"${deleteFor?.title ?? ""}" will be removed from your chapters, with its uploaded PDF and saved work.${deleteFor?.partner_state === "working" ? " It is being worked on now: deleting stops it first." : ""} This can't be undone.`}
        isLoading={isDeleting}
        error={deleteError}
      />

      {/* Reconciliation questions popup */}
      <SourceQuestionsModal
        subject={questionsFor}
        onClose={() => setQuestionsFor(null)}
        onSaved={() => void fetchSubjects()}
      />

      {/* Correcting where a chapter sits, when core files it differently */}
      <ChapterCorrectionModal
        subject={correctionFor}
        onClose={() => setCorrectionFor(null)}
      />
      <LiveChapterCorrectionModal
        subject={liveCorrectionFor}
        onClose={() => setLiveCorrectionFor(null)}
        onOutcomes={setOutcomesFor}
        onTitle={setCorrectionFor}
        onUpload={onUploadClick}
      />
      <OutcomesCorrectionModal
        subject={outcomesFor}
        onClose={() => setOutcomesFor(null)}
      />
      <OutcomeCheckModal
        subject={outcomeCheckFor}
        onClose={() => setOutcomeCheckFor(null)}
      />

      {/* Completing a chapter's questions (ADR 0036) */}
      <SourceAuthoringModal
        subject={authoringFor}
        initialStep={authoringStep}
        onClose={() => {
          setAuthoringFor(null);
          setAuthoringStep(null);
        }}
        onSaved={() => void fetchSubjects()}
      />

      {/* The whole lesson, reviewed, corrected and published over this list */}
      <LessonReviewModal
        subject={lessonFor}
        onClose={() => setLessonFor(null)}
        onChanged={() => {
          void fetchSubjects({ background: true });
          void redrawSummary.refresh();
        }}
      />

      {/* Review & publish popup */}
      <SourceReleaseModal
        subject={releaseFor}
        onClose={() => setReleaseFor(null)}
        onReviewRedraws={(subject) => {
          setReleaseFor(null);
          openRedraws(subject);
        }}
        onOpenStep={(subject, sectionKey) => {
          setReleaseFor(null);
          setAuthoringStep(sectionKey);
          setAuthoringFor(subject);
        }}
        onPublished={() => void fetchSubjects()}
      />

      {/* Ingestion report popup */}
      <SourceReportModal
        subject={reportFor}
        onClose={() => setReportFor(null)}
        onAddQuestions={setAuthoringFor}
        onUploadAgain={(subject) => onUploadClick(subject)}
        onReviewRelease={setReleaseFor}
      />

      {/* Visual review popup */}
      <VisualsModal
        subject={visualsFor}
        counts={visualsFor ? visualsIndex.countsFor(visualsFor) : null}
        summary={visualsFor ? redrawSummary.summaryFor(visualsFor) : null}
        initialTab={visualsTab}
        onClose={() => {
          setVisualsFor(null);
          setVisualsTab(null);
          void visualsIndex.refresh();
          void redrawSummary.refresh();
        }}
        onChanged={() => {
          void visualsIndex.refresh();
          void redrawSummary.refresh();
        }}
      />

      {/* Ingested PDF Viewer */}
      <IngestedPdfViewer />
    </div>
  );
}
