import { create } from "zustand";
import { leaveWithLoader } from "@/features/auth/leaveWithLoader";
import { asError } from "@/utils/errors";
import { sourcesService } from "../services/sourcesService";
import { partnerStudentsService } from "../services/partnerStudentsService";
import type {
  ChapterCorrection,
  ExcludedPages,
  ExcludedPagesDecision,
  SourceReleaseRef,
  SourceOutcome,
  GenedProblem,
  RegisterSourceInput,
  SourceProgress,
  SourceState,
  PartnerScreen,
  RegenerateStage,
  SourceView,
  OutcomeCheckDecisions,
} from "../types/sources";
import type { LessonStatus } from "../types/lesson";
import { forgetSent, sentCount } from "../utils/lessonReview";

export interface Student {
  id: string;
  name: string; // mapped from API `username`
  grade: string;
  initials?: string;
  status: "APPROVED" | "PENDING";
}

/**
 * One row of the Subject Registry: a partner-registered chapter source
 * (ADR 0014). `id` is its `source_id`, the same key the visual library uses.
 */
export interface Subject {
  id: string;
  source_id: string;
  /** The chapter's printed title. */
  title: string;
  book_title: string;
  chapter_ordinal: number;
  /** The exact taxonomy subject name. */
  subject: string;
  grade: number;
  board: string;
  publisher: string;
  /** What the partner sees: working, needs_you, ready_to_publish, live or gened_problem. */
  partner_state: PartnerScreen;
  partner_actions: string[];
  /** Set only for a chapter reviewed as one lesson; null keeps the earlier review screens. */
  lesson_status?: LessonStatus | null;
  partner_sections: string[];
  state: SourceState;
  /** Why a run failed or needs review, in plain words. */
  detail: string | null;
  /** The last run left a review report (`sourcesService.report`). */
  has_report: boolean;
  /** Reconciliation questions the last run is waiting on (`sourcesService.questions`). */
  questions: number;
  /** How far the current run is, while `running` (null before it first reports). */
  progress: SourceProgress | null;
  /** Pages the server left out at upload as the solutions appendix; the partner confirms or includes them. */
  excluded_pages: ExcludedPages | null;
  /** What is being ingested, how far each step got and where the result went (`IngestionPathPanel`). */
  edition_label: string;
  pdf_file_name: string;
  page_count: number;
  first_pdf_page: number;
  last_pdf_page: number;
  strand: string;
  lo_codes: string[];
  visuals: Record<string, number> | null;
  release: SourceReleaseRef | null;
  /** The server's next step for this chapter; null from a server that predates it. */
  outcome: SourceOutcome | null;
  gened_problem?: GenedProblem | null;
  /** The last run left questions to complete (`SourceAuthoringModal`); how many the partner did; AI drafts' state. */
  has_authoring: boolean;
  authored: number;
  queued_at: string | null;
  started_at: string | null;
  finished_at: string | null;
  created_at: string;
}

export function toSubject(source: SourceView): Subject {
  // A lesson uploaded but never started reads "preparing" on the server, with nothing going on: the partner can start it.
  const unstarted =
    source.partner_status === "preparing" && source.state === "registered";
  return {
    id: source.source_id,
    source_id: source.source_id,
    title: source.chapter.title,
    book_title: source.book_title,
    chapter_ordinal: source.chapter.ordinal,
    subject: source.subject,
    grade: source.grade,
    board: source.board,
    publisher: source.publisher,
    // The server calls a slow lesson "working"; the partner sees the calm "taking longer" it also uses elsewhere.
    partner_state:
      source.partner_status === "taking_longer"
        ? "gened_problem"
        : unstarted
          ? "needs_you"
          : source.partner_state,
    lesson_status: source.partner_status ?? null,
    partner_actions: unstarted ? ["start"] : (source.partner_actions ?? []),
    partner_sections: source.partner_sections ?? [],
    state: source.state,
    detail: source.detail,
    has_report: source.has_report,
    questions: source.questions,
    progress: source.progress ?? null,
    excluded_pages: source.excluded_pages ?? null,
    edition_label: source.edition_label,
    pdf_file_name: source.pdf_file_name,
    page_count: source.page_count,
    first_pdf_page: source.chapter.first_pdf_page,
    last_pdf_page: source.chapter.last_pdf_page,
    strand: source.strand,
    lo_codes: source.lo_codes,
    visuals: source.visuals,
    release: source.release ?? null,
    outcome: source.outcome ?? null,
    gened_problem: source.gened_problem ?? null,
    has_authoring: source.has_authoring ?? false,
    authored: source.authored ?? 0,
    queued_at: source.queued_at,
    started_at: source.started_at ?? null,
    finished_at: source.finished_at,
    created_at: source.created_at,
  };
}

export interface SubjectFilters {
  grade?: number | null;
  subject?: string;
  state?: SourceState;
  search?: string;
}

export interface SubjectPagination {
  total_count: number;
  limit: number;
  offset: number;
}

interface PartnerState {
  // --- Analytics Data ---
  students: Student[];
  pendingRequests: Student[];
  numberOfPendingRequests: number;
  totalEnrollments: number;
  selectedStudent: Student | null;

  // --- Subject Data ---
  subjects: Subject[];
  /** The chapter just uploaded and started: the registry opens it, scrolls to it and marks it, then clears this. */
  justUploadedId: string | null;
  clearJustUploaded: () => void;
  /** Said on the list after an upload whose chapter was saved but whose run did not start. */
  uploadNotice: string | null;
  clearUploadNotice: () => void;
  subjectFilters: SubjectFilters;
  subjectPagination: SubjectPagination;

  // --- UI State ---
  isLoading: boolean;
  isSubjectsLoading: boolean;
  /** The last list read's error message while reads keep failing; null once one succeeds. */
  subjectsError: string | null;
  /** Consecutive failed list reads. */
  subjectsFailures: number;
  showUploadModal: boolean;

  // --- PDF Viewer State ---
  viewerPdfUrl: string | null;
  viewerTitle: string | null;
  isViewerLoading: boolean;
  viewerError: string | null;

  // --- Actions ---
  // Analytics Actions
  setSelectedStudent: (student: Student | null) => void;
  fetchStudents: () => Promise<void>;
  approveRequest: (studentId: string) => Promise<void>;
  rejectRequest: (studentId: string) => Promise<void>;
  /** End an approved student's membership but keep the record (status REVOKED); unlike `removeStudent`, which deletes it. */
  revokeStudent: (studentId: string) => Promise<void>;

  // Subject Actions
  /** Re-read the list. `background` (polling) leaves the loading flag alone. A response older than one already
   * applied is dropped. */
  fetchSubjects: (options?: { background?: boolean }) => Promise<void>;
  setSubjectFilters: (filters: SubjectFilters) => void;
  setSubjectOffset: (offset: number) => void;
  /** Register a chapter and queue its first run; throws `ApiRequestError` with a readable message. */
  uploadSource: (input: RegisterSourceInput) => Promise<void>;
  startIngestion: (sourceId: string) => Promise<void>;
  /** Save the corrected chapter details, then run the chapter again. */
  correctChapter: (sourceId: string, place: ChapterCorrection) => Promise<void>;
  correctOutcomes: (sourceId: string, loCodes: string[]) => Promise<void>;
  /** Confirm the outcome check: GenEd continues by itself, the partner runs nothing again. */
  confirmOutcomeCheck: (
    sourceId: string,
    decisions: OutcomeCheckDecisions,
  ) => Promise<void>;
  /** Take back every change last sent for a lesson, newest first; the version before them is ready again. */
  undoLessonChanges: (sourceId: string) => Promise<void>;
  /** Halt a working chapter at the next unit boundary; committed work is kept (409 when it is not working). */
  stopIngestion: (sourceId: string) => Promise<void>;
  /** Redo one stage of a chapter (optionally only some units); spends model calls, so callers confirm first. */
  regenerateStage: (
    sourceId: string,
    stage: RegenerateStage,
    units?: string[] | null,
  ) => Promise<void>;
  /** Answer about the pages left out at upload: confirm the cut, or include them (the chapter runs again). */
  decideExcludedPages: (
    sourceId: string,
    decision: ExcludedPagesDecision,
  ) => Promise<void>;
  removeSubject: (sourceId: string) => Promise<void>;
  removeStudent: (studentId: string) => Promise<void>;
  setShowUploadModal: (show: boolean) => void;

  // PDF Viewer Actions
  openIngestedPdf: (subject: Subject) => Promise<void>;
  closePdfViewer: () => void;

  // Auth/Logout Action
  logoutPartner: () => void;
}

/** Swap one row for the server's latest copy of it. */
function replaceSubject(
  set: (fn: (state: PartnerState) => Partial<PartnerState>) => void,
  source: SourceView,
) {
  const next = toSubject(source);
  set((state) => ({
    subjects: state.subjects.map((s) => (s.id === next.id ? next : s)),
  }));
}

/** The viewer shows the PDF from an object URL; free it when it's replaced or closed. */
function revokeViewerUrl(url: string | null) {
  if (url?.startsWith("blob:")) URL.revokeObjectURL(url);
}

const getInitials = (name: string) =>
  name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

const API_URL = process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") || "";
if (!API_URL) {
  throw new Error(
    "NEXT_PUBLIC_API_URL is required. Set it in your .env.local file.",
  );
}

/** The signed-in partner's id (their user id), as login stored it. */
function storedPartnerId(): string | undefined {
  return (
    localStorage.getItem("gened_partner_id")?.replace(/['"]+/g, "") || undefined
  );
}

function requirePartnerId(): string {
  const partnerId = storedPartnerId();
  if (!partnerId) throw new Error("No partner ID found");
  return partnerId;
}

/** List reads in the order they were sent, and the newest one applied: a slow older response must not overwrite it. */
let subjectsRequestSeq = 0;
let subjectsAppliedSeq = 0;

export const usePartnerStore = create<PartnerState>((set, get) => ({
  students: [],
  pendingRequests: [],
  numberOfPendingRequests: 0,
  totalEnrollments: 0,
  selectedStudent: null,
  subjects: [],
  justUploadedId: null,
  clearJustUploaded: () => set({ justUploadedId: null }),
  uploadNotice: null,
  clearUploadNotice: () => set({ uploadNotice: null }),
  subjectFilters: {},
  subjectPagination: { total_count: 0, limit: 20, offset: 0 },
  isLoading: false,
  isSubjectsLoading: false,
  subjectsError: null,
  subjectsFailures: 0,
  showUploadModal: false,
  viewerPdfUrl: null,
  viewerTitle: null,
  isViewerLoading: false,
  viewerError: null,

  setSelectedStudent: (student) => set({ selectedStudent: student }),
  setShowUploadModal: (show) => set({ showUploadModal: show }),

  // -- PDF Viewer actions ---------------------------------------------------
  openIngestedPdf: async (subject) => {
    revokeViewerUrl(get().viewerPdfUrl);
    set({
      isViewerLoading: true,
      viewerError: null,
      viewerTitle: subject.title,
      viewerPdfUrl: null,
    });

    try {
      const blob = await sourcesService.pdfBlob(subject.source_id);
      set({ viewerPdfUrl: URL.createObjectURL(blob), isViewerLoading: false });
    } catch (error) {
      console.error("openIngestedPdf error:", error);
      set({
        isViewerLoading: false,
        viewerError:
          asError(error).message || "PDF not available for this document.",
      });
    }
  },

  closePdfViewer: () => {
    revokeViewerUrl(get().viewerPdfUrl);
    set({
      viewerPdfUrl: null,
      viewerTitle: null,
      isViewerLoading: false,
      viewerError: null,
    });
  },

  // -- Students and the approval queue ------------------------------------
  // Approved students come from `/partner/students` (which lists every state,
  // plus a counts row); the queue from `/partner/requests` (PENDING only), so a
  // rejected or revoked student never shows up as a request.
  fetchStudents: async () => {
    const partnerId = storedPartnerId();
    if (!partnerId) return;

    set({ isLoading: true });
    try {
      const [{ rows, counts }, requests] = await Promise.all([
        partnerStudentsService.students(partnerId),
        partnerStudentsService.requests(partnerId),
      ]);
      const students: Student[] = rows
        .filter((row) => row.status === "APPROVED")
        .map((row) => ({
          id: row.id,
          name: row.username,
          grade: String(row.grade),
          initials: getInitials(row.username),
          status: "APPROVED",
        }));
      const pendingRequests: Student[] = requests.map((request) => ({
        id: request.student_id,
        name: request.name,
        grade: String(request.grade),
        initials: getInitials(request.name),
        status: "PENDING",
      }));
      set({
        students,
        pendingRequests,
        numberOfPendingRequests: pendingRequests.length,
        totalEnrollments: counts?.approved_count ?? students.length,
        isLoading: false,
      });
    } catch (error) {
      console.error("fetchStudents error:", error);
      set({ isLoading: false });
    }
  },

  // -- Approve request (backend-first) ------------------------------------
  approveRequest: async (studentId) => {
    await partnerStudentsService.setStatus(
      requirePartnerId(),
      studentId,
      "APPROVED",
    );

    // Backend confirmed — update local state
    set((state) => {
      const request = state.pendingRequests.find((r) => r.id === studentId);
      if (!request) return state;

      const approvedStudent: Student = {
        ...request,
        status: "APPROVED",
        initials: getInitials(request.name),
      };

      const newPending = state.pendingRequests.filter(
        (r) => r.id !== studentId,
      );

      return {
        pendingRequests: newPending,
        numberOfPendingRequests: newPending.length,
        students: [approvedStudent, ...state.students],
        totalEnrollments: state.totalEnrollments + 1,
        selectedStudent: null,
      };
    });
  },

  // -- Reject request (backend-first) ------------------------------------─
  rejectRequest: async (studentId) => {
    await partnerStudentsService.setStatus(
      requirePartnerId(),
      studentId,
      "REJECTED",
    );

    // Backend confirmed — remove from pending
    set((state) => {
      const newPending = state.pendingRequests.filter(
        (r) => r.id !== studentId,
      );
      return {
        pendingRequests: newPending,
        numberOfPendingRequests: newPending.length,
        selectedStudent: null,
      };
    });
  },

  // -- Revoke an approved student (backend-first) -------------------------
  revokeStudent: async (studentId) => {
    await partnerStudentsService.setStatus(
      requirePartnerId(),
      studentId,
      "REVOKED",
    );

    set((state) => ({
      students: state.students.filter((s) => s.id !== studentId),
      totalEnrollments: Math.max(0, state.totalEnrollments - 1),
      selectedStudent:
        state.selectedStudent?.id === studentId ? null : state.selectedStudent,
    }));
  },

  // -- Subject actions ----------------------------------------------------
  setSubjectFilters: (filters) => {
    set({
      subjectFilters: filters,
      subjectPagination: { ...get().subjectPagination, offset: 0 },
    });
  },

  setSubjectOffset: (offset) => {
    set((state) => ({
      subjectPagination: { ...state.subjectPagination, offset },
    }));
  },

  fetchSubjects: async (options) => {
    const background = options?.background ?? false;
    const seq = ++subjectsRequestSeq;
    if (!background) set({ isSubjectsLoading: true });
    const { subjectFilters, subjectPagination } = get();

    try {
      const page = await sourcesService.list({
        grade: subjectFilters.grade ?? undefined,
        subject: subjectFilters.subject,
        state: subjectFilters.state,
        search: subjectFilters.search,
        limit: subjectPagination.limit,
        offset: subjectPagination.offset,
      });
      if (seq < subjectsAppliedSeq) return;
      subjectsAppliedSeq = seq;
      set({
        ...(background ? {} : { isSubjectsLoading: false }),
        subjectsError: null,
        subjectsFailures: 0,
        subjects: page.items.map(toSubject),
        subjectPagination: {
          total_count: page.total_count,
          limit: page.limit,
          offset: page.offset,
        },
      });
    } catch (error) {
      console.error("fetchSubjects error:", error);
      if (seq < subjectsAppliedSeq) return;
      set((state) => ({
        ...(background ? {} : { isSubjectsLoading: false }),
        subjectsError: error instanceof Error ? error.message : String(error),
        subjectsFailures: state.subjectsFailures + 1,
      }));
    }
  },

  uploadSource: async (input) => {
    // A refused register throws: the form shows why. Once the chapter is saved, a refused start must not lose it.
    const source = await sourcesService.register(input);
    let started = true;
    try {
      await sourcesService.start(source.source_id);
    } catch (error) {
      console.error("uploadSource start error:", error);
      started = false;
    }
    // Back to the first page, where the new chapter is (newest first).
    set({
      subjectPagination: { ...get().subjectPagination, offset: 0 },
      justUploadedId: source.source_id,
      uploadNotice: started ? null : "Uploaded; it didn't start — press Start",
    });
    await get().fetchSubjects();
  },

  correctChapter: async (sourceId, place) => {
    const corrected = await sourcesService.correctChapter(sourceId, place);
    replaceSubject(set, corrected); // GenEd continues by itself: the server queued the run
  },

  correctOutcomes: async (sourceId, loCodes) => {
    const corrected = await sourcesService.correctOutcomes(sourceId, loCodes);
    replaceSubject(set, corrected); // GenEd continues by itself: the server queued the run
  },

  confirmOutcomeCheck: async (sourceId, decisions) => {
    const source = await sourcesService.confirmOutcomeCheck(
      sourceId,
      decisions,
    );
    replaceSubject(set, source);
  },

  startIngestion: async (sourceId) => {
    const source = await sourcesService.start(sourceId);
    replaceSubject(set, source);
  },

  undoLessonChanges: async (sourceId) => {
    try {
      for (let left = sentCount(sourceId); left > 0; left -= 1) {
        const { draft_revision_id } =
          await sourcesService.revisionStatus(sourceId);
        if (!draft_revision_id) break;
        const { digest } = await sourcesService.lesson(
          sourceId,
          draft_revision_id,
        );
        await sourcesService.editLesson(sourceId, digest, {
          resource_id: "chapter",
          target: "chapter",
          scope: "shared",
          operation: "undo",
        });
      }
    } catch (error) {
      // Zoovi has already made the change part of the lesson: it is corrected in the lesson from here on.
      if (asError(error).status !== 422) throw error;
      forgetSent(sourceId);
      // An earlier try got part of the way: with nothing left to take back, it is done.
      if (asError(error).message !== "nothing_to_undo")
        throw new Error(
          "These changes are already in the lesson. Change it again once it's ready.",
        );
    }
    forgetSent(sourceId);
    replaceSubject(set, await sourcesService.get(sourceId));
  },

  stopIngestion: async (sourceId) => {
    await sourcesService.stop(sourceId);
    replaceSubject(set, await sourcesService.get(sourceId));
  },

  regenerateStage: async (sourceId, stage, units) => {
    await sourcesService.regenerate(sourceId, stage, units);
    replaceSubject(set, await sourcesService.get(sourceId));
  },

  decideExcludedPages: async (sourceId, decision) => {
    const source = await sourcesService.decideExcludedPages(sourceId, decision);
    replaceSubject(set, source);
  },

  removeSubject: async (sourceId) => {
    await sourcesService.remove(sourceId);
    set((state) => ({
      subjects: state.subjects.filter((s) => s.id !== sourceId),
      subjectPagination: {
        ...state.subjectPagination,
        total_count: Math.max(0, state.subjectPagination.total_count - 1),
      },
    }));
  },

  removeStudent: async (studentId) => {
    await partnerStudentsService.remove(requirePartnerId(), studentId);

    set((state) => ({
      students: state.students.filter((s) => s.id !== studentId),
      totalEnrollments: Math.max(0, state.totalEnrollments - 1),
    }));
  },

  // -- Logout ------------------------------------------------------------─
  logoutPartner: () => {
    localStorage.removeItem("gened_user_role");
    localStorage.removeItem("gened_auth_token");
    localStorage.removeItem("gened_user_profile");
    localStorage.removeItem("gened_partner_id");
    set({
      students: [],
      pendingRequests: [],
      numberOfPendingRequests: 0,
      subjects: [],
      subjectFilters: {},
      subjectPagination: { total_count: 0, limit: 20, offset: 0 },
      selectedStudent: null,
      totalEnrollments: 0,
    });
    leaveWithLoader("/");
  },
}));
