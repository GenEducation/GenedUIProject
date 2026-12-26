import { authFetch } from "@/utils/authFetch";
import type {
  AuthoredQuestions,
  AuthoringResponse,
  AddedQuestion,
  BankPackage,
  BankQuestionContent,
  ShortenSuggestion,
  RejectionReason,
  ChapterCorrection,
  DeviceReview,
  ExcludedPagesDecision,
  LearningOutcome,
  PartnerBook,
  QuestionsResponse,
  RecordedAnswer,
  ReleaseDecision,
  ReleaseDecisionResult,
  SourceRelease,
  RegisterSourceInput,
  SourceListParams,
  SourceListResponse,
  SourceView,
  RegenerateStage,
  ActivityReview,
  OutcomeCheck,
  OutcomeCheckDecisions,
} from "../types/sources";
import type { LessonEdit, LessonView, RevisionStatus, StepQuestion } from "../types/lesson";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") || "";

const SOURCES_BASE = `${API_BASE_URL}/v1/sources`;

function toQuery(params: object = {}): string {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === "") continue;
    query.set(key, String(value));
  }
  const qs = query.toString();
  return qs ? `?${qs}` : "";
}

const sourcePath = (id: string) => `${SOURCES_BASE}/${encodeURIComponent(id)}`;

/**
 * Partner chapter sources (ADR 0014): upload a chapter, start its ingestion,
 * watch its state. Every route needs the PARTNER role and only ever returns
 * the caller's own sources; the owner comes from the token, never a field.
 *
 * No `response.ok` checks: `authFetch` throws `ApiRequestError` on any non-OK
 * response, carrying the backend's readable `message` (a 422 says what's
 * wrong with an upload; a 409 says why a start/cancel/delete doesn't fit).
 */
export const sourcesService = {
  activityReviews: async (id: string): Promise<ActivityReview[]> =>
    (
      await authFetch(
        `${API_BASE_URL}/v1/activity-reviews/${encodeURIComponent(id)}`,
      )
    ).json(),

  overrideActivityVerdict: async (
    sourceId: string,
    evaluationId: string,
    objective: number,
    verdict: "met" | "not_met" | "not_judged",
    reason: string,
  ): Promise<void> => {
    await authFetch(
      `${API_BASE_URL}/v1/activity-reviews/${encodeURIComponent(sourceId)}/${encodeURIComponent(evaluationId)}/override`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ objective, verdict, reason }),
      },
    );
  },
  list: async (params?: SourceListParams): Promise<SourceListResponse> => {
    const response = await authFetch(`${SOURCES_BASE}${toQuery(params)}`);
    return response.json();
  },

  register: async (input: RegisterSourceInput): Promise<SourceView> => {
    const form = new FormData();
    form.append("file", input.file);
    for (const key of [
      "board",
      "publisher",
      "subject",
      "grade",
      "book_title",
      "edition_label",
      "chapter_ordinal",
      "chapter_title",
      "first_pdf_page",
      "last_pdf_page",
      "strand",
    ] as const) {
      form.append(key, String(input[key]));
    }
    input.lo_codes.forEach((code) => form.append("lo_codes", code));
    (input.full_coverage_codes ?? []).forEach((code) =>
      form.append("full_coverage_codes", code),
    );
    const response = await authFetch(SOURCES_BASE, {
      method: "POST",
      body: form,
    });
    return response.json();
  },

  /** Queue a run; the worker picks it up. */
  start: async (id: string): Promise<SourceView> => {
    const response = await authFetch(`${sourcePath(id)}/ingestions`, {
      method: "POST",
    });
    return response.json();
  },

  /** Which version of the chapter's lesson is live and which is the open draft. */
  revisionStatus: async (id: string): Promise<RevisionStatus> =>
    (await authFetch(`${sourcePath(id)}/revision`)).json(),

  /** One version of the lesson, in teaching order. */
  lesson: async (id: string, revisionId: string): Promise<LessonView> =>
    (
      await authFetch(
        `${sourcePath(id)}/revisions/${encodeURIComponent(revisionId)}`,
      )
    ).json(),

  /** One correction, made on a new draft of the version `digest` names (409 when that is no longer the latest). */
  editLesson: async (
    id: string,
    digest: string,
    edit: LessonEdit,
  ): Promise<{ revision_id: string }> =>
    (
      await authFetch(`${sourcePath(id)}/draft`, {
        method: "PATCH",
        headers: { "If-Match": digest },
        body: JSON.stringify(edit),
      })
    ).json(),

  /** One complete question for a step, from Zoovi; nothing is stored until it is accepted (`editLesson`). */
  suggestQuestion: async (
    id: string,
    ask: { node_id: string; idea?: string; declined: string[]; removed: string[] },
  ): Promise<StepQuestion> =>
    (
      await authFetch(`${sourcePath(id)}/draft/questions/suggest`, {
        method: "POST",
        body: JSON.stringify(ask),
      })
    ).json(),

  /** The partner's own question back, with why the device couldn't show it. Refused when it isn't complete. */
  checkQuestion: async (
    id: string,
    stepId: string,
    question: AddedQuestion,
  ): Promise<StepQuestion> =>
    (
      await authFetch(`${sourcePath(id)}/draft/questions/check`, {
        method: "POST",
        body: JSON.stringify({ node_id: stepId, question }),
      })
    ).json(),

  /** Publish exactly the version reviewed; repeating the same `key` returns the same result. */
  publishLesson: async (
    id: string,
    view: Pick<LessonView, "revision_id" | "digest">,
    key: string,
  ): Promise<void> => {
    await authFetch(`${sourcePath(id)}/revisions/publish`, {
      method: "POST",
      headers: { "Idempotency-Key": key },
      body: JSON.stringify({
        revision_id: view.revision_id,
        artifact_hash: view.digest,
      }),
    });
  },

  /** Correct the chapter's book, edition, number or title; GenEd then continues by itself. */
  correctChapter: async (
    id: string,
    place: ChapterCorrection,
  ): Promise<SourceView> => {
    const response = await authFetch(`${sourcePath(id)}/chapter`, {
      method: "PUT",
      body: JSON.stringify(place),
    });
    return response.json();
  },

  /** Set the chapter's learning outcomes (any non-empty set of its board, subject and grade); it can then run again. */
  correctOutcomes: async (
    id: string,
    loCodes: string[],
  ): Promise<SourceView> => {
    const response = await authFetch(`${sourcePath(id)}/outcomes`, {
      method: "PUT",
      body: JSON.stringify({ lo_codes: loCodes }),
    });
    return response.json();
  },

  /** What the pages teach against the chosen outcomes (404 until a run reported it). */
  outcomeCheck: async (id: string): Promise<OutcomeCheck> => {
    const response = await authFetch(`${sourcePath(id)}/outcome-check`);
    return response.json();
  },

  /** Confirm every outcome-check decision at once; GenEd continues by itself (nothing to run again). */
  confirmOutcomeCheck: async (
    id: string,
    decisions: OutcomeCheckDecisions,
  ): Promise<SourceView> => {
    const response = await authFetch(`${sourcePath(id)}/outcome-check`, {
      method: "POST",
      body: JSON.stringify(decisions),
    });
    return response.json();
  },

  /** One chapter, as the list shows it (the Working screen polls this). */
  get: async (id: string): Promise<SourceView> =>
    (await authFetch(sourcePath(id))).json(),

  /** Halt a working chapter at the next unit boundary; everything committed is kept. 404 if the server has no
   * 409 if the chapter is not queued or running. Returns the chapter, now needs_you with `resume`. */
  stop: async (id: string): Promise<SourceView> =>
    (await authFetch(`${sourcePath(id)}/stop`, { method: "POST" })).json(),

  /** Redo one stage (`units` narrows it; null is all of it). 202; 409 while a run is going or nothing stored matches. */
  regenerate: async (
    id: string,
    stage: RegenerateStage,
    units?: string[] | null,
  ): Promise<{ stage: string; dropped: string[] }> =>
    (
      await authFetch(`${sourcePath(id)}/regenerate`, {
        method: "POST",
        body: JSON.stringify({ stage, units: units ?? null }),
      })
    ).json(),

  /** Confirm the pages left out at upload as the solutions, or include them (the chapter runs again). 409 when
   * nothing is waiting for an answer or the chapter is still running. */
  decideExcludedPages: async (
    id: string,
    decision: ExcludedPagesDecision,
  ): Promise<SourceView> => {
    const response = await authFetch(`${sourcePath(id)}/excluded-pages`, {
      method: "PUT",
      body: JSON.stringify({ decision }),
    });
    return response.json();
  },

  remove: async (id: string): Promise<void> => {
    await authFetch(sourcePath(id), { method: "DELETE" });
  },

  /** The last run's reconciliation questions. 404 when the chapter has none waiting. */
  questions: async (id: string): Promise<QuestionsResponse> => {
    const response = await authFetch(`${sourcePath(id)}/reconciliation`);
    return response.json();
  },

  /** Record answers (merged with any already recorded). 422 carries a plain-language reason. */
  answerQuestions: async (
    id: string,
    decisions: Record<string, RecordedAnswer>,
  ): Promise<QuestionsResponse> => {
    const response = await authFetch(`${sourcePath(id)}/reconciliation`, {
      method: "PUT",
      body: JSON.stringify({ decisions }),
    });
    return response.json();
  },

  /** The last run's review report, as Markdown. 404 ("This chapter has no report yet.") before one exists. */
  report: async (id: string): Promise<string> => {
    const response = await authFetch(`${sourcePath(id)}/report`);
    return response.text();
  },

  /** How much of the chapter's questions and pictures each device can show. Read only; empty counts before any bank exists. */
  deviceReview: async (id: string): Promise<DeviceReview[]> => {
    const response = await authFetch(`${sourcePath(id)}/device-review`);
    return response.json();
  },

  /** The chapter's newest release and its proposals. 404 until a ready run has been staged for review. */
  release: async (id: string): Promise<SourceRelease> => {
    const response = await authFetch(`${sourcePath(id)}/release`);
    return response.json();
  },

  /** Record decisions on the newest release; each is recorded or refused on its own (a stale hash is refused). */
  decideRelease: async (
    id: string,
    decisions: ReleaseDecision[],
  ): Promise<ReleaseDecisionResult[]> => {
    const response = await authFetch(`${sourcePath(id)}/release/decisions`, {
      method: "POST",
      body: JSON.stringify({ decisions }),
    });
    return response.json();
  },

  /**
   * Publish the newest release; a 409 says what still blocks it. While redraws are still queued, drawing or
   * waiting for review the backend answers 409 with `details.reason ===
   * "redraws_open"` and the counts; ask the partner, then call again with
   * `acknowledgeOpenRedraws`.
   */
  publishRelease: async (
    id: string,
    artifactHash: string,
    acknowledgeOpenRedraws = false,
  ): Promise<Record<string, unknown>> => {
    const response = await authFetch(`${sourcePath(id)}/release/publish`, {
      method: "POST",
      body: JSON.stringify({
        artifact_hash: artifactHash,
        ...(acknowledgeOpenRedraws ? { acknowledge_open_redraws: true } : {}),
      }),
    });
    return response.json();
  },

  /** What the last run offers to complete when it found too few questions, and what the partner completed. */
  authoring: async (id: string): Promise<AuthoringResponse> => {
    const response = await authFetch(`${sourcePath(id)}/authoring`);
    return response.json();
  },

  /** Replace the partner's keys and questions; a 422 says which one doesn't fit. Then run the chapter again. */
  saveAuthoring: async (
    id: string,
    authored: AuthoredQuestions,
  ): Promise<AuthoringResponse> => {
    const response = await authFetch(`${sourcePath(id)}/authoring`, {
      method: "PUT",
      body: JSON.stringify(authored),
    });
    return response.json();
  },

  /** The chapter's AI-prepared assessment package (backend ADR 0047). */
  bank: async (id: string): Promise<BankPackage> =>
    (await authFetch(`${sourcePath(id)}/bank`)).json(),

  acceptQuestion: async (
    id: string,
    questionId: string,
    version: number,
  ): Promise<BankPackage> =>
    (
      await authFetch(`${sourcePath(id)}/bank/questions/${questionId}/accept`, {
        method: "POST",
        body: JSON.stringify({ version }),
      })
    ).json(),

  rejectQuestion: async (
    id: string,
    questionId: string,
    version: number,
    reason: RejectionReason,
    note?: string,
  ): Promise<BankPackage> =>
    (
      await authFetch(`${sourcePath(id)}/bank/questions/${questionId}/reject`, {
        method: "POST",
        body: JSON.stringify({ version, reason, note: note || null }),
      })
    ).json(),

  editQuestion: async (
    id: string,
    questionId: string,
    version: number,
    question: BankQuestionContent,
  ): Promise<BankPackage> =>
    (
      await authFetch(`${sourcePath(id)}/bank/questions/${questionId}`, {
        method: "PUT",
        body: JSON.stringify({ version, question }),
      })
    ).json(),

  acceptQuestions: async (
    id: string,
    items: { question_id: string; version: number }[],
  ): Promise<BankPackage> =>
    (
      await authFetch(`${sourcePath(id)}/bank/accept`, {
        method: "POST",
        body: JSON.stringify({ items }),
      })
    ).json(),

  /** Keep a concept Zoovi put on hold (ADR 0049); its objectives then need questions like any other. */
  keepConcept: async (id: string, conceptKey: string): Promise<BankPackage> =>
    (
      await authFetch(
        `${sourcePath(id)}/bank/concepts/${encodeURIComponent(conceptKey)}/keep`,
        { method: "POST" },
      )
    ).json(),

  /** Accept the definition the audit proposed for a held concept; the next run applies it to the concept. */
  acceptCorrection: async (
    id: string,
    conceptKey: string,
  ): Promise<BankPackage> =>
    (
      await authFetch(
        `${sourcePath(id)}/bank/concepts/${encodeURIComponent(conceptKey)}/accept-correction`,
        { method: "POST" },
      )
    ).json(),

  /** Add the partner's own question or activity to the chapter's bank, for one objective (ADR 0049). */
  createQuestion: async (
    id: string,
    question: BankQuestionContent,
  ): Promise<BankPackage> =>
    (
      await authFetch(`${sourcePath(id)}/bank/questions`, {
        method: "POST",
        body: JSON.stringify({ question }),
      })
    ).json(),

  /** A suggested shorter version of a question the device refuses only for its length. Nothing is stored: the partner saves
   * it with `editQuestion`. 422 when the question is not refused for length; 503 when no suggestion can be made now. */
  suggestShorter: async (
    id: string,
    questionId: string,
    version: number,
  ): Promise<ShortenSuggestion> =>
    (
      await authFetch(
        `${sourcePath(id)}/bank/questions/${questionId}/shorten`,
        {
          method: "POST",
          body: JSON.stringify({ version }),
        },
      )
    ).json(),

  /** Ask for more questions for one part of the chapter, with optional short hints (a context or style); a null part
   * retries the chapter's own question authoring (the GenEd-problem Try again). */
  refillPart: async (
    id: string,
    sectionKey: string | null,
    hints: string[] = [],
  ): Promise<BankPackage> =>
    (
      await authFetch(`${sourcePath(id)}/bank/refill`, {
        method: "POST",
        body: JSON.stringify({ section_key: sectionKey, hints }),
      })
    ).json(),

  /** Approve the accepted questions: the chapter runs again with them, and its release is reviewed as before. */
  approveBank: async (id: string, version: string): Promise<BankPackage> =>
    (
      await authFetch(`${sourcePath(id)}/bank/approve`, {
        method: "POST",
        body: JSON.stringify({ version }),
      })
    ).json(),

  /** The uploaded PDF, as a Blob for an object URL (the route needs auth, so no plain link). */
  pdfBlob: async (id: string): Promise<Blob> => {
    const response = await authFetch(`${sourcePath(id)}/pdf`);
    return response.blob();
  },

  learningOutcomes: async (
    board: string,
    subject: string,
    grade: number,
  ): Promise<LearningOutcome[]> => {
    const response = await authFetch(
      `${SOURCES_BASE}/learning-outcomes${toQuery({ board, subject, grade })}`,
    );
    return response.json();
  },

  /**
   * The books this partner filed chapters under, most recently used first;
   * `subject` (exact catalogue name) and `grade` narrow it. Never another
   * partner's books: the backend scopes it to the signed-in partner.
   */
  books: async (
    params: { subject?: string; grade?: number } = {},
  ): Promise<PartnerBook[]> => {
    const response = await authFetch(`${SOURCES_BASE}/books${toQuery(params)}`);
    return response.json();
  },

  /** Strand codes the subject's published components already use. */
  strands: async (subject: string): Promise<string[]> => {
    const response = await authFetch(
      `${SOURCES_BASE}/strands${toQuery({ subject })}`,
    );
    return response.json();
  },
};
