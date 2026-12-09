"use client";

/**
 * Everything the review screen knows and can do, in one place: the chapter's question bank (Zoovi's drafts, decided on the
 * server one click at a time) and the partner's textbook work (answers to printed questions, rewrites, picture choices, which
 * save by themselves), joined into one list of lesson steps by ``buildSteps``. One ``finish`` saves what is left and approves.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { asError } from "@/utils/errors";
import { ApiRequestError } from "@/utils/authFetch";
import { sourcesService } from "../../services/sourcesService";
import { usePartnerStore } from "../../store/usePartnerStore";
import { pendingSteps } from "../GenerationStatus";
import { partnerQuestion, waitsOnPlan, type WriteTarget } from "../StepGuide";
import { AUTOSAVE_MS, BANK_POLL_MS, STUCK_AFTER_MIN } from "./constants";
import { answerOf, draftOf, uniqueRemoved, type AnswerDraft } from "./forms";
import { buildSteps } from "./model";
import { deviceFixes } from "./deviceFix";
import type {
  AddedQuestion,
  AuthoredQuestions,
  AuthoringResponse,
  BankPackage,
  BankQuestion,
  BankRun,
  RejectionReason,
  ShortenSuggestion,
} from "../../types/sources";

/** A shorter version the backend suggested for a question the device refuses for length, fetched before it is asked for. */
export type Suggestion =
  | { status: "loading" }
  | { status: "ready"; s: ShortenSuggestion & { prompt: string } }
  /** No shorter version keeps the meaning, or none could be made now: the partner edits it instead. */
  | { status: "none"; why: string };

export type SystemIssue =
  | { kind: "stuck"; minutes: number }
  | { kind: "failed"; run: BankRun }
  | { kind: "no_plan"; steps: number; whole: boolean };

export function useReviewModel({
  sourceId,
  onSaved,
  onFinished,
}: {
  sourceId: string;
  /** Something was stored: the chapter list refreshes. */
  onSaved: () => void;
  /** The chapter was approved, or its textbook work saved: the popup closes. */
  onFinished: () => void;
}) {
  const [pkg, setPkg] = useState<BankPackage | null>(null);
  const [authoring, setAuthoring] = useState<AuthoringResponse | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [answers, setAnswers] = useState<Record<string, AnswerDraft>>({});
  const [added, setAdded] = useState<AddedQuestion[]>([]);
  const [removedKeys, setRemovedKeys] = useState<Set<string>>(new Set());
  const [pictureChoices, setPictureChoices] = useState<Record<string, string>>({});
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const rev = useRef(0);

  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [finishing, setFinishing] = useState(false);

  const [fresh, setFresh] = useState<Set<string>>(() => new Set());
  const [arrived, setArrived] = useState<{ count: number; sectionKeys: string[] } | null>(null);
  const seen = useRef<Set<string> | null>(null);
  const clearArrived = useCallback(() => setArrived(null), []);
  const clearNotice = useCallback(() => setNotice(null), []);
  const [now, setNow] = useState(() => Date.now());
  /** Questions the partner chose to keep app-only this session: decided, so no longer warned about. */
  const [keptAppOnly, setKeptAppOnly] = useState<Set<string>>(() => new Set());
  const [suggestions, setSuggestions] = useState<Record<string, Suggestion>>({});
  const asked = useRef<Set<string>>(new Set());

  const adoptAuthoring = useCallback((raw: AuthoringResponse) => {
    const res = { ...raw, removed: uniqueRemoved(raw.removed) };
    setAuthoring(res);
    setAnswers(
      Object.fromEntries(
        res.removed.map((q) => [q.item_key, draftOf(q, res.authored.answers[q.item_key])]),
      ),
    );
    setAdded(res.authored.added);
    setRemovedKeys(new Set(res.authored.removed ?? []));
    setPictureChoices(res.authored.pictures ?? {});
  }, []);

  const loadBank = useCallback(
    () =>
      sourcesService
        .bank(sourceId)
        .then(setPkg)
        .catch((e) => setError(asError(e).message || "Couldn't load Zoovi's questions.")),
    [sourceId],
  );

  useEffect(() => {
    let cancelled = false;
    Promise.allSettled([sourcesService.bank(sourceId), sourcesService.authoring(sourceId)]).then(
      ([bank, auth]) => {
        if (cancelled) return;
        if (bank.status === "fulfilled") setPkg(bank.value);
        if (auth.status === "fulfilled") adoptAuthoring(auth.value);
        if (bank.status === "rejected" && auth.status === "rejected")
          setLoadError(asError(bank.reason).message || "Couldn't load the chapter's questions.");
        setLoaded(true);
      },
    );
    return () => {
      cancelled = true;
    };
  }, [sourceId, adoptAuthoring]);

  // Questions that weren't there before are badged New and announced, never slipped in unannounced.
  useEffect(() => {
    if (!pkg) return;
    const known = seen.current;
    const ids = pkg.questions.map((q) => q.question_id);
    if (!known) {
      seen.current = new Set(ids);
      return;
    }
    const arrivals = pkg.questions.filter((q) => q.state === "draft" && !known.has(q.question_id));
    for (const id of ids) known.add(id);
    if (!arrivals.length) return;
    setFresh((prev) => new Set([...prev, ...arrivals.map((q) => q.question_id)]));
    setArrived({
      count: arrivals.length,
      sectionKeys: [...new Set(arrivals.map((q) => q.section_key))],
    });
  }, [pkg]);

  const runs = useMemo(() => pkg?.runs ?? [], [pkg]);
  const preparing = runs.some((r) => r.state === "queued" || r.state === "running");
  const queued = preparing && !runs.some((r) => r.state === "running");
  useEffect(() => {
    if (!preparing) return;
    const t = setInterval(() => {
      setNow(Date.now());
      void loadBank();
    }, BANK_POLL_MS);
    return () => clearInterval(t);
  }, [preparing, loadBank]);

  // ---- Zoovi's questions: each decision is stored at once. ----
  const act = useCallback((key: string, call: () => Promise<BankPackage>) => {
    setBusy(key);
    setError(null);
    setNotice(null);
    return call()
      .then((next) => {
        setPkg(next);
        if (next.skipped?.length)
          setNotice(
            `${next.skipped.length} ${next.skipped.length === 1 ? "question needs" : "questions need"} your check first and ${next.skipped.length === 1 ? "was" : "were"} left to decide.`,
          );
        if (next.stale?.length) setNotice("Some questions changed since you opened them. Check them again.");
        return true;
      })
      .catch((e) => {
        setError(asError(e).message || "That didn't work. Please try again.");
        return false;
      })
      .finally(() => setBusy(null));
  }, []);

  const accept = (q: BankQuestion) =>
    act(q.question_id, () => sourcesService.acceptQuestion(sourceId, q.question_id, q.version));
  const reject = (q: BankQuestion, reason: RejectionReason, note: string) =>
    act(q.question_id, () =>
      sourcesService.rejectQuestion(sourceId, q.question_id, q.version, reason, note),
    );
  const acceptMany = (key: string, qs: BankQuestion[]) =>
    act(`all:${key}`, () =>
      sourcesService.acceptQuestions(
        sourceId,
        qs.map((q) => ({ question_id: q.question_id, version: q.version })),
      ),
    );
  const edit = (q: BankQuestion, body: AddedQuestion) =>
    act(q.question_id, () =>
      sourcesService.editQuestion(sourceId, q.question_id, q.version, {
        body: { ...body, origin: q.question.body.origin },
        meta: q.question.meta,
      }),
    );
  const keep = (conceptKey: string) =>
    act(`keep:${conceptKey}`, () => sourcesService.keepConcept(sourceId, conceptKey));
  /** Take the curriculum audit's corrected definition for a held concept. */
  const acceptCorrection = (conceptKey: string) =>
    act(`correct:${conceptKey}`, () => sourcesService.acceptCorrection(sourceId, conceptKey));
  /** The backend's coverage review of one step: its recommended set to accept, and what it is still short of. */
  const reviewPart = (sectionKey: string) => pkg?.review?.parts.find((p) => p.section_key === sectionKey);
  /** Accept the step's recommended set (one per independent family) in one go. */
  const acceptRecommended = (sectionKey: string) => {
    const part = reviewPart(sectionKey);
    return part?.recommended_to_accept.length
      ? act(`rec:${sectionKey}`, () => sourcesService.acceptQuestions(sourceId, part.recommended_to_accept))
      : Promise.resolve(false);
  };
  /** Per step, the one goal the partner asked Zoovi to write for (null: the whole step), so only that goal says so. */
  const [askedGoal, setAskedGoal] = useState<Record<string, string | null>>({});
  const ask = (sectionKey: string, hints: string[] = [], goal: string | null = null) => {
    setAskedGoal((m) => ({ ...m, [sectionKey]: goal }));
    return act(`more:${sectionKey}`, () =>
      sourcesService.refillPart(sourceId, sectionKey, hints).catch((e) => {
        // 409: Zoovi is already writing for this step (one request per step at a time). The ask has landed, so it isn't an
        // error: reload, and the step shows Zoovi writing like any other request.
        if (e instanceof ApiRequestError && e.status === 409) return sourcesService.bank(sourceId);
        throw e;
      }),
    );
  };
  /** The goal Zoovi was asked to write for in this step, or null when it was asked for the whole step. */
  const askedFor = (sectionKey: string): string | null => askedGoal[sectionKey] ?? null;
  // ---- The device: fixes are ready before the partner asks. ----
  const suggestionKey = (q: BankQuestion) => `${q.question_id}:${q.version}`;
  /** Ask the backend for a shorter version once per question version; the card shows it as soon as it lands. */
  const prefetchSuggestion = useCallback(
    (q: BankQuestion) => {
      const key = `${q.question_id}:${q.version}`;
      if (asked.current.has(key)) return;
      asked.current.add(key);
      setSuggestions((m) => ({ ...m, [key]: { status: "loading" } }));
      sourcesService
        .suggestShorter(sourceId, q.question_id, q.version)
        .then((s) =>
          setSuggestions((m) => ({
            ...m,
            [key]:
              s.prompt === null
                ? { status: "none", why: "No shorter version keeps the question's meaning. Shorten it yourself." }
                : { status: "ready", s: { ...s, prompt: s.prompt } },
          })),
        )
        .catch(() =>
          setSuggestions((m) => ({
            ...m,
            [key]: { status: "none", why: "A shorter version couldn't be made just now. Shorten it yourself." },
          })),
        );
    },
    [sourceId],
  );
  const suggestion = (q: BankQuestion): Suggestion | undefined => suggestions[suggestionKey(q)];
  /** A saved edit leaves the question a draft: accept its new version so the fix counts at once. */
  const acceptEdited = async (id: string, saved: BankPackage) => {
    const latest = saved.questions.find((x) => x.question_id === id);
    return latest && latest.state === "draft" ? sourcesService.acceptQuestion(sourceId, id, latest.version) : saved;
  };
  /** Use the suggested shorter version: one edit, then accept, so the question counts and goes to the device. */
  const applyShorter = (q: BankQuestion, s: ShortenSuggestion & { prompt: string }) =>
    act(q.question_id, async () => {
      const body = q.question.body;
      const saved = await sourcesService.editQuestion(sourceId, q.question_id, q.version, {
        body: { ...body, prompt: s.prompt, ...(s.options && body.options ? { options: s.options } : {}) },
        meta: q.question.meta,
      });
      return acceptEdited(q.question_id, saved);
    });
  /** The partner's own fix, saved from the device editor: accept it too. */
  const fixSaved = (q: BankQuestion, saved: BankPackage) =>
    act(q.question_id, () => acceptEdited(q.question_id, saved));
  /** A full edit made to fit the device (fewer choices, plain symbols): saved, then accepted. */
  const editAndAccept = (q: BankQuestion, body: AddedQuestion) =>
    act(q.question_id, async () => {
      const saved = await sourcesService.editQuestion(sourceId, q.question_id, q.version, {
        body: { ...body, origin: q.question.body.origin },
        meta: q.question.meta,
      });
      return acceptEdited(q.question_id, saved);
    });
  const keepAppOnly = (q: BankQuestion) => setKeptAppOnly((prev) => new Set(prev).add(q.question_id));
  /** Accept a question the device can't show, as the partner's choice: it counts in the app, and stops being warned about. */
  const acceptAppOnly = (q: BankQuestion) => {
    keepAppOnly(q);
    return accept(q);
  };

  /** The partner's own question for one goal: added, then accepted, so it counts at once. */
  const write = (target: WriteTarget, body: AddedQuestion) =>
    act("write", async () => {
      const created = await sourcesService.createQuestion(sourceId, partnerQuestion(body, target));
      const mine = created.questions.find(
        (q) => q.state === "draft" && (q.question_id === body.id || q.question.body.id === body.id),
      );
      return mine
        ? sourcesService.acceptQuestion(sourceId, mine.question_id, mine.version)
        : created;
    });

  // ---- The partner's textbook work: saves by itself shortly after each change. ----
  const touch = () => {
    rev.current += 1;
    setDirty(true);
    setError(null);
  };
  const removed = useMemo(() => authoring?.removed ?? [], [authoring]);
  const keyed = useMemo(
    () =>
      removed.flatMap((q) => {
        const a = answers[q.item_key] && answerOf(q, answers[q.item_key]);
        return a ? [[q.item_key, a] as const] : [];
      }),
    [removed, answers],
  );
  const pictureDecisions =
    removedKeys.size + Object.keys(pictureChoices).filter((k) => !removedKeys.has(k)).length;
  const textbookTotal = keyed.length + added.length + pictureDecisions;

  const save = useCallback(async (): Promise<boolean> => {
    if (!authoring) return true;
    const at = rev.current;
    setSaving(true);
    setError(null);
    try {
      const body: AuthoredQuestions = {
        answers: Object.fromEntries(keyed),
        added,
        removed: [...removedKeys],
        pictures: Object.fromEntries(
          Object.entries(pictureChoices).filter(([k]) => !removedKeys.has(k)),
        ),
      };
      const res = await sourcesService.saveAuthoring(sourceId, body);
      setAuthoring((prev) => (prev ? { ...prev, authored_at: res.authored_at } : prev));
      if (rev.current === at) setDirty(false);
      onSaved();
      return true;
    } catch (e) {
      setError(asError(e).message || "Your answers weren't saved. Please try again.");
      return false;
    } finally {
      setSaving(false);
    }
  }, [authoring, keyed, added, removedKeys, pictureChoices, sourceId, onSaved]);

  // A failed save waits for the next change instead of retrying in a loop.
  useEffect(() => {
    if (!dirty || saving || finishing || error) return;
    const t = setTimeout(() => void save(), AUTOSAVE_MS);
    return () => clearTimeout(t);
  }, [dirty, saving, finishing, error, save]);

  const setAnswer = (itemKey: string, draft: AnswerDraft) => {
    setAnswers((prev) => ({ ...prev, [itemKey]: draft }));
    touch();
  };
  const putAdded = (q: AddedQuestion) => {
    setAdded((prev) =>
      prev.some((x) => x.id === q.id) ? prev.map((x) => (x.id === q.id ? q : x)) : [...prev, q],
    );
    touch();
  };
  const removeAdded = (id: string) => {
    setAdded((prev) => prev.filter((x) => x.id !== id));
    touch();
  };
  const removePictures = (keys: string[], remove: boolean) => {
    setRemovedKeys((prev) => {
      const next = new Set(prev);
      for (const k of keys) {
        if (remove) next.add(k);
        else next.delete(k);
      }
      return next;
    });
    touch();
  };
  const choosePicture = (key: string, figure: string | null) => {
    setPictureChoices((prev) => {
      const next = { ...prev };
      if (figure) next[key] = figure;
      else delete next[key];
      return next;
    });
    touch();
  };

  // ---- The chapter as steps. ----
  const generating = useMemo(() => pendingSteps(runs), [runs]);
  /** Zoovi has an open question request for this step (or for the whole chapter): asking again would be refused. */
  const writingFor = (sectionKey: string) => generating.has(sectionKey) || generating.has("*");
  const work = useMemo(
    () => ({ answers, added, removedKeys, pictureChoices }),
    [answers, added, removedKeys, pictureChoices],
  );
  const steps = useMemo(
    () => buildSteps({ pkg, authoring, work, fresh, generating, queued, keptAppOnly }),
    [pkg, authoring, work, fresh, generating, queued, keptAppOnly],
  );
  const fixes = useMemo(() => deviceFixes(pkg, keptAppOnly), [pkg, keptAppOnly]);
  const neededFixes = fixes.filter((f) => f.needed);
  const hasBank = (pkg?.nodes.length ?? 0) > 0;

  // ---- What is wrong on GenEd's side, most serious first. ----
  const issues: SystemIssue[] = [];
  const queuedSince = queued
    ? Math.min(
        ...runs.filter((r) => r.state === "queued").map((r) => new Date(r.created_at).getTime()),
      )
    : NaN;
  const waited = Number.isFinite(queuedSince) ? Math.round((now - queuedSince) / 60_000) : 0;
  if (queued && waited >= STUCK_AFTER_MIN) issues.push({ kind: "stuck", minutes: waited });
  const lastRun = runs.reduce<BankRun | null>((a, r) => (!a || r.created_at > a.created_at ? r : a), null);
  if (!preparing && lastRun && (lastRun.state === "failed" || lastRun.state === "stopped"))
    issues.push({ kind: "failed", run: lastRun });
  const planless = (pkg?.nodes ?? []).filter(
    (n) => !n.publishable && waitsOnPlan(pkg?.actions?.find((a) => a.section_key === n.section_key)),
  ).length;
  const whole =
    hasBank &&
    !preparing &&
    (pkg?.nodes ?? []).every(
      (n) => !n.publishable && n.concepts.every((c) => c.obligations.length === 0),
    );
  if (whole || planless) issues.push({ kind: "no_plan", steps: planless, whole });

  /** Question authoring GenEd gave up on after its retries: the partner may try again. */
  const authoringProblem = usePartnerStore((st) => {
    const p = st.subjects.find((x) => x.id === sourceId)?.gened_problem;
    return p?.kind === "authoring" ? p : null;
  });

  // ---- Finishing: one button for everything. ----
  // The backend's own coverage review decides: an older backend without it leaves the step check alone.
  const shortParts = (pkg?.review?.parts ?? []).filter((p) => !p.covered);
  const notCovered = pkg?.review ? !pkg.review.all_covered : false;
  const approvedNow =
    !!pkg?.approval?.approved && pkg.approval.coverage_ready && steps.every((s) => s.group === "done");
  const approvalVoided = !pkg?.approval?.approved && !!pkg?.approval?.approved_at;
  const left = steps.filter((s) => s.group !== "done").length;
  const canFinish = hasBank ? left === 0 && !notCovered && !approvedNow : textbookTotal > 0;

  const finish = async () => {
    setFinishing(true);
    setError(null);
    try {
      if (dirty && !(await save())) return;
      // Textbook work alone needs nothing run after it: GenEd carries on by itself once it is saved (ADR 0054).
      if (hasBank && pkg) await sourcesService.approveBank(sourceId, pkg.version);
      onSaved();
      onFinished();
    } catch (e) {
      setError(asError(e).message || "That didn't go through. Please try again.");
    } finally {
      setFinishing(false);
    }
  };

  return {
    loaded,
    loadError,
    pkg,
    authoring,
    steps,
    hasBank,
    queued,
    preparing,
    issues,
    authoringProblem,
    shortParts,
    notCovered,
    approvedNow,
    approvalVoided,
    left,
    canFinish,
    finishing,
    finish,
    busy,
    error,
    notice,
    clearNotice,
    reload: loadBank,
    arrived,
    clearArrived,
    writingFor,
    // the device
    fixes,
    neededFixes,
    keptAppOnly,
    prefetchSuggestion,
    suggestion,
    applyShorter,
    fixSaved,
    editAndAccept,
    keepAppOnly,
    acceptAppOnly,
    limits: pkg?.device_limits,
    sourceId,
    // Zoovi's questions
    accept,
    reject,
    acceptMany,
    edit,
    keep,
    acceptCorrection,
    reviewPart,
    acceptRecommended,
    ask,
    askedFor,
    write,
    // textbook work
    answers,
    setAnswer,
    putAdded,
    removeAdded,
    removedKeys,
    pictureChoices,
    removePictures,
    choosePicture,
    dirty,
    saving,
    savedAt: authoring?.authored_at ?? null,
    saveNow: save,
    textbookCounts: { answers: keyed.length, added: added.length, pictures: pictureDecisions },
    concepts: authoring?.concepts ?? [],
    sections: authoring?.sections ?? [],
  };
}

export type ReviewModel = ReturnType<typeof useReviewModel>;
