import { http, HttpResponse } from "msw";
import type {
  AuthoredQuestions,
  AuthoringResponse,
  BankPackage,
  LearningOutcome,
  PartnerBook,
  QuestionsResponse,
  RecordedAnswer,
  ReleaseDecision,
  SourceRelease,
  SourceState,
  SourceView,
  PartnerScreen,
} from "@/features/partner/types/sources";

const BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:0/test-api";
const SOURCES = `${BASE}/v1/sources`;

/**
 * SYNTHETIC partner chapter sources (ADR 0014). Titles are labelled SYNTHETIC;
 * the learning-outcome codes mirror the shape of the taxonomy's, not its text.
 */
export const SYNTHETIC_OUTCOMES: LearningOutcome[] = [
  {
    code: "G6-MATH-LO1.1.1",
    name: "SYNTHETIC outcome one",
    competency_code: "G6-MATH-C1.1",
    competency_name: "SYNTHETIC competency A",
  },
  {
    code: "G6-MATH-LO1.2.1",
    name: "SYNTHETIC outcome two",
    competency_code: "G6-MATH-C1.2",
    competency_name: "Fractions & decimals",
  },
];

/** A third outcome of the same subject and grade, for the tests of choosing outcomes a chapter was not uploaded with. */
export const SYNTHETIC_OTHER_OUTCOME: LearningOutcome = {
  code: "G6-MATH-LO1.3.1",
  name: "SYNTHETIC outcome three",
  competency_code: "G6-MATH-C1.3",
  competency_name: "SYNTHETIC competency C",
};


type PartnerFields = Pick<
  SourceView,
  "partner_state" | "partner_actions" | "partner_sections"
>;

const ACTION_FOR_NEXT_STEP: Record<string, string | undefined> = {
  answer_questions: "answer_questions",
  add_questions: "approve_questions",
  review_questions: "approve_questions",
  outcome_check: "outcome_check",
  fix_outcomes: "fix_outcomes",
  fix_chapter_details: "fix_chapter_details",
  fix_edition_label: "fix_edition_label",
  upload_again: "upload_again",
  upload_pages_with_questions: "upload_again",
  upload_clearer_pdf: "upload_clearer_pdf",
  review_visuals: "review_pictures",
  redraw_pictures: "review_pictures",
  review_release: "publish",
  start: "start",
};

/**
 * What the server's `partner_state` / `partner_actions` would be for a fixture written in the old vocabulary
 * (`state`, `outcome.next_step`). Fixtures that care set the partner fields themselves.
 */
export function partnerFieldsFor(s: SourceView): PartnerFields {
  const fields = (
    partner_state: PartnerScreen,
    partner_actions: string[] = [],
  ): PartnerFields => ({ partner_state, partner_actions, partner_sections: [] });
  if (s.gened_problem) return fields("gened_problem");
  if (s.state === "queued" || s.state === "running") return fields("working");
  if (s.state === "registered") return fields("needs_you", ["start"]);
  if (s.state === "review_needed") return fields("needs_you", ["answer_questions"]);
  const step = s.outcome?.next_step;
  if (s.release?.state === "published" || step === "none") return fields("live");
  const code = step ? ACTION_FOR_NEXT_STEP[step] : undefined;
  if (code === "publish") return fields("ready_to_publish", ["publish"]);
  if (code) return fields("needs_you", [code]);
  if (step === "prepare_release" || step === "wait") return fields("working");
  if (step === "contact_gened" || step === "run_again")
    return fields("gened_problem");
  if (s.state === "ready") return fields("ready_to_publish", ["publish"]);
  return fields("gened_problem");
}

/** Partner fields a test set on purpose; every other source's are derived from its current state. */
const explicitPartner = new Map<string, PartnerFields>();
const PARTNER_KEYS = ["partner_state", "partner_actions", "partner_sections"] as const;

/** The fixture's sources: partner fields are derived on every read, so a handler that changes `state` stays honest. */
class SourceStore extends Map<string, SourceView> {
  private view(s: SourceView): SourceView {
    return { ...s, ...(explicitPartner.get(s.source_id) ?? partnerFieldsFor(s)) };
  }
  override get(id: string) {
    const s = super.get(id);
    return s && this.view(s);
  }
  override set(id: string, s: SourceView) {
    // A handler that moves the run on (a new `state`) retires the screen a test pinned for the old one.
    if (super.get(id) && super.get(id)!.state !== s.state)
      explicitPartner.delete(id);
    const raw = { ...s } as Partial<SourceView>;
    for (const k of PARTNER_KEYS) delete raw[k];
    return super.set(id, raw as SourceView);
  }
  override values() {
    return [...super.values()].map((s) => this.view(s))[Symbol.iterator]();
  }
}

let seq = 0;

export function makeSource(overrides: Partial<SourceView> = {}): SourceView {
  seq += 1;
  const id =
    overrides.source_id ??
    `synthetic-press-synthetic-book-6-ch${seq}-${String(seq).padStart(10, "0")}`;
  const source: SourceView = {
    partner_state: "needs_you",
    partner_actions: [],
    partner_sections: [],
    source_id: id,
    board: "CBSE",
    publisher: "synthetic_press",
    subject: "Mathematics",
    grade: 6,
    book_title: "SYNTHETIC Book",
    edition_label: "SYNTHETIC TEST DATA",
    chapter: {
      ordinal: seq,
      title: `SYNTHETIC chapter ${seq}`,
      first_pdf_page: 1,
      last_pdf_page: 3,
    },
    pdf_file_name: "synthetic.pdf",
    page_count: 3,
    strand: "synthetic_strand",
    lo_codes: ["G6-MATH-LO1.2.1"],
    state: "registered",
    detail: null,
    visuals: null,
    has_report: false,
    questions: 0,
    progress: null,
    release: null,
    queued_at: null,
    started_at: null,
    finished_at: null,
    created_at: new Date(Date.UTC(2026, 0, 1, 0, seq)).toISOString(),
    updated_at: new Date(Date.UTC(2026, 0, 1, 0, seq)).toISOString(),
    ...overrides,
  };
  if (
    overrides.partner_state !== undefined ||
    overrides.partner_actions !== undefined
  )
    explicitPartner.set(id, {
      partner_state: source.partner_state,
      partner_actions: source.partner_actions,
      partner_sections: source.partner_sections,
    });
  return { ...source, ...(explicitPartner.get(id) ?? partnerFieldsFor(source)) };
}

const store = new SourceStore();
const reports = new Map<string, string>();
const questions = new Map<string, QuestionsResponse>();
const releases = new Map<string, SourceRelease>();
const authoring = new Map<string, AuthoringResponse>();
/** Drafts the fake worker returns for the next suggestions request (they arrive on the next GET). */
const banks = new Map<string, BankPackage>();
/** Like core: any change to the accepted questions voids the last approval (it no longer matches). */
const voidApproval = (b: BankPackage) => {
  if (b.approval)
    b.approval = { ...b.approval, approved: false, coverage_ready: false };
};
/** The last authored questions PUT, for asserting what the screen sent. */
export let lastAuthored: AuthoredQuestions | null = null;
/** The last release decisions POST, for asserting what the screen sent. */
export let lastReleaseDecisions: ReleaseDecision[] | null = null;
/** The last answers PUT, for asserting what the screen sent. */
/** The last regenerate POST body and the last stopped source, for asserting what the screen called. */
export let lastRegenerate: { id: string; body: unknown } | null = null;
export let lastStop: string | null = null;
export let lastAnswers: Record<string, RecordedAnswer> | null = null;
let strands: string[] = ["synthetic_existing"];
/** The last upload's multipart fields, for asserting what the form sent. */
export let lastUpload: Record<string, string | string[]> | null = null;

export const sourcesFixture = {
  /** Pass a factory so `makeSource` numbering restarts at 1 in every test. */
  reset(build?: () => SourceView[]) {
    store.clear();
    reports.clear();
    explicitPartner.clear();
    lastRegenerate = null;
    lastStop = null;
    questions.clear();
    releases.clear();
    authoring.clear();
    banks.clear();
    lastAuthored = null;
    lastReleaseDecisions = null;
    lastAnswers = null;
    seq = 0;
    strands = ["synthetic_existing"];
    lastUpload = null;
    for (const s of build?.() ?? []) store.set(s.source_id, s);
  },
  get: (id: string) => store.get(id),
  /** Make a source show a given screen whatever its legacy state says. */
  setPartner: (id: string, fields: Partial<PartnerFields>) => {
    const s = store.get(id);
    if (s) explicitPartner.set(id, { ...s, ...fields });
  },
  set: (s: SourceView) => void store.set(s.source_id, s),
  setState: (id: string, state: SourceState, detail: string | null = null) => {
    const s = store.get(id);
    if (s) store.set(id, { ...s, state, detail });
  },
  setStrands: (next: string[]) => void (strands = next),
  /** Make a source wait on reconciliation questions (state `review_needed`), as the worker does. */
  setQuestions: (id: string, q: QuestionsResponse) => {
    questions.set(id, q);
    const s = store.get(id);
    if (s)
      store.set(id, {
        ...s,
        state: "review_needed",
        questions: q.questions.length,
      });
  },
  /** Give a source a staged release, as the worker does when a run ends ready. */
  /** Make a source a run that found too few questions the partner can complete (ADR 0036), as the worker does. */
  setAuthoring: (id: string, a: AuthoringResponse) => {
    authoring.set(id, structuredClone(a));
    const s = store.get(id);
    if (s) {
      store.set(id, {
        ...s,
        state: "invalid",
        has_authoring: true,
        outcome: {
          next_step: "add_questions",
          findings: [
            { check: "single_component_share", count: 1, owner: "partner" },
          ],
          can_run_again: false,
          run_again_blocked: "same_result",
        },
      });
    }
  },
  /** The chapter's AI-prepared package, as core would serve it (backend ADR 0047). */
  setBank: (id: string, bank: BankPackage) =>
    void banks.set(id, structuredClone(bank)),
  getBank: (id: string) => banks.get(id),
  setRelease: (id: string, release: SourceRelease) =>
    void releases.set(id, structuredClone(release)),
  getRelease: (id: string) => releases.get(id),
  /** Give a source a review report (and `has_report: true`), as the worker does when a run finishes. */
  setReport: (id: string, markdown: string) => {
    reports.set(id, markdown);
    const s = store.get(id);
    if (s) store.set(id, { ...s, has_report: true });
  },
};

const conflict = (message: string) =>
  HttpResponse.json(
    { error_code: "HTTP_409", message, request_id: "req-synthetic" },
    { status: 409 },
  );
const notFound = () =>
  HttpResponse.json(
    { message: "This chapter was not found." },
    { status: 404 },
  );

const SINGLE_FIELDS = [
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
] as const;

const STARTABLE = new Set<SourceState>([
  "registered",
  "review_needed",
  "invalid",
  "ready",
  "failed",
]);
export const sourcesHandlers = [
  http.get(`${SOURCES}/learning-outcomes`, ({ request }) => {
    const q = new URL(request.url).searchParams;
    const known = q.get("subject") === "Mathematics" && q.get("grade") === "6";
    return HttpResponse.json(known ? SYNTHETIC_OUTCOMES : []);
  }),

  http.get(`${SOURCES}/strands`, () => HttpResponse.json(strands)),
  // Mirrors the backend: each distinct book (title and edition) of the partner's own sources, newest first.
  http.get(`${SOURCES}/books`, ({ request }) => {
    const q = new URL(request.url).searchParams;
    const books = new Map<string, PartnerBook>();
    const newestFirst = [...store.values()].sort((a, b) =>
      a.created_at < b.created_at ? 1 : -1,
    );
    for (const s of newestFirst) {
      if (q.get("subject") && s.subject !== q.get("subject")) continue;
      if (q.get("grade") && s.grade !== Number(q.get("grade"))) continue;
      const key = [s.book_title, s.edition_label, s.subject, s.grade].join("|");
      const found = books.get(key);
      if (found) found.chapters += 1;
      else
        books.set(key, {
          book_title: s.book_title,
          edition_label: s.edition_label,
          board: s.board,
          publisher: s.publisher,
          subject: s.subject,
          grade: s.grade,
          chapters: 1,
          last_used_at: s.created_at,
        });
    }
    return HttpResponse.json([...books.values()]);
  }),

  http.get(SOURCES, ({ request }) => {
    const q = new URL(request.url).searchParams;
    const limit = Number(q.get("limit") ?? 20);
    const offset = Number(q.get("offset") ?? 0);
    const search = q.get("search")?.toLowerCase();
    const items = [...store.values()]
      .filter((s) => !q.get("state") || s.state === q.get("state"))
      .filter((s) => !q.get("subject") || s.subject === q.get("subject"))
      .filter((s) => !q.get("grade") || s.grade === Number(q.get("grade")))
      .filter(
        (s) =>
          !search ||
          `${s.book_title} ${s.chapter.title}`.toLowerCase().includes(search),
      )
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
    return HttpResponse.json({
      items: items.slice(offset, offset + limit),
      total_count: items.length,
      limit,
      offset,
    });
  }),

  http.post(SOURCES, async ({ request }) => {
    const form = await request.formData();
    const fields: Record<string, string | string[]> = {};
    for (const key of SINGLE_FIELDS) {
      const [value] = form.getAll(key);
      if (value !== undefined) fields[key] = String(value);
    }
    fields.lo_codes = form.getAll("lo_codes").map(String);
    fields.full_coverage_codes = form.getAll("full_coverage_codes").map(String);
    lastUpload = fields;
    if (Number(fields.last_pdf_page) > 3) {
      return HttpResponse.json(
        {
          message:
            "The page range must be within 1 to 3, first page before last.",
        },
        { status: 422 },
      );
    }
    const source = makeSource({
      subject: String(fields.subject),
      grade: Number(fields.grade),
      book_title: String(fields.book_title),
      chapter: {
        ordinal: Number(fields.chapter_ordinal),
        title: String(fields.chapter_title),
        first_pdf_page: Number(fields.first_pdf_page),
        last_pdf_page: Number(fields.last_pdf_page),
      },
      strand: String(fields.strand),
      lo_codes: fields.lo_codes as string[],
    });
    store.set(source.source_id, source);
    return HttpResponse.json(source, { status: 201 });
  }),

  http.get(`${SOURCES}/:id`, ({ params }) => {
    const s = store.get(String(params.id));
    return s ? HttpResponse.json(s) : notFound();
  }),

  http.post(`${SOURCES}/:id/ingestions`, ({ params }) => {
    const s = store.get(String(params.id));
    if (!s) return notFound();
    // A lost run comes back as `run_again` whatever its state says (backend: a stale `running` row).
    const lost =
      s.outcome?.next_step === "run_again" && s.outcome.can_run_again;
    if (!STARTABLE.has(s.state) && !lost)
      return conflict(`This chapter is already ${s.state}.`);
    const next = { ...s, state: "queued" as const, detail: null };
    store.set(s.source_id, next);
    return HttpResponse.json(store.get(next.source_id) ?? next, { status: 202 });
  }),

  // ADR 0054: halt a working chapter at the next unit boundary; it returns to the partner's hands.
  http.post(`${SOURCES}/:id/stop`, ({ params }) => {
    const s = store.get(String(params.id));
    if (!s) return notFound();
    if (s.state !== "queued" && s.state !== "running")
      return conflict("This chapter is not being worked on.");
    lastStop = s.source_id;
    store.set(s.source_id, { ...s, state: "registered" });
    explicitPartner.set(s.source_id, {
      partner_state: "needs_you",
      partner_actions: ["resume"],
      partner_sections: [],
    });
    return HttpResponse.json(store.get(s.source_id));
  }),

  http.post(`${SOURCES}/:id/regenerate`, async ({ params, request }) => {
    const s = store.get(String(params.id));
    if (!s) return notFound();
    if (s.partner_state === "working")
      return conflict("A run is going; wait for it to finish.");
    const body = (await request.json()) as { stage: string };
    lastRegenerate = { id: s.source_id, body };
    return HttpResponse.json({ stage: body.stage, dropped: [] }, { status: 202 });
  }),

  http.delete(`${SOURCES}/:id/ingestions`, ({ params }) => {
    const s = store.get(String(params.id));
    if (!s) return notFound();
    if (s.state !== "queued")
      return conflict(
        "Only a chapter that is still waiting to start can be cancelled.",
      );
    const next = { ...s, state: "registered" as const };
    store.set(s.source_id, next);
    return HttpResponse.json(store.get(next.source_id) ?? next);
  }),

  http.delete(`${SOURCES}/:id`, ({ params }) => {
    const s = store.get(String(params.id));
    if (!s) return notFound();
    // Mirrors the backend: a source a published release came from is kept, because learners study it.
    if (
      s.release?.state === "published" ||
      releases.get(s.source_id)?.release.state === "published"
    ) {
      return conflict(
        "A published chapter cannot be deleted: learners study it.",
      );
    }
    store.delete(s.source_id);
    return new HttpResponse(null, { status: 204 });
  }),

  // Mirrors the backend: correct where the chapter sits, refused while it runs or when another chapter has the place.
  http.put(`${SOURCES}/:id/chapter`, async ({ params, request }) => {
    const s = store.get(String(params.id));
    if (!s) return notFound();
    if (s.state === "queued" || s.state === "running") {
      return conflict(
        "This chapter is running; correct it once the run has finished.",
      );
    }
    const place = (await request.json()) as {
      book_title: string;
      edition_label: string;
      chapter_ordinal: number;
      chapter_title: string;
    };
    const taken = [...store.values()].find(
      (o) =>
        o.source_id !== s.source_id &&
        o.book_title === place.book_title &&
        o.chapter.ordinal === place.chapter_ordinal,
    );
    if (taken)
      return conflict(
        `Chapter ${place.chapter_ordinal} of this book is already uploaded as '${taken.chapter.title}'.`,
      );
    const next = {
      ...s,
      book_title: place.book_title,
      edition_label: place.edition_label,
      chapter: {
        ...s.chapter,
        ordinal: place.chapter_ordinal,
        title: place.chapter_title,
      },
      // The backend queues the continuation itself for a chapter that has run: the partner never runs it again.
      state: s.state === "registered" ? s.state : ("queued" as const),
      outcome: {
        next_step:
          s.state === "registered" ? ("start" as const) : ("wait" as const),
        findings: [],
        can_run_again: s.state === "registered",
        run_again_blocked:
          s.state === "registered" ? null : ("already_running" as const),
      },
    };
    store.set(s.source_id, next);
    return HttpResponse.json(store.get(next.source_id) ?? next);
  }),

  // Mirrors the backend: any non-empty set of the chapter's board, subject and grade outcomes, never while running.
  http.put(`${SOURCES}/:id/outcomes`, async ({ params, request }) => {
    const s = store.get(String(params.id));
    if (!s) return notFound();
    if (s.state === "queued" || s.state === "running") {
      return conflict(
        "This chapter is running; change its outcomes once the run has finished.",
      );
    }
    const { lo_codes } = (await request.json()) as { lo_codes: string[] };
    const known =
      s.subject === "Mathematics" && s.grade === 6
        ? [...SYNTHETIC_OUTCOMES, SYNTHETIC_OTHER_OUTCOME].map((o) => o.code)
        : [];
    const unknown = lo_codes.filter((c) => !known.includes(c));
    if (unknown.length)
      return conflict(
        `Not learning outcomes of this subject and grade: ${unknown.join(", ")}.`,
      );
    const next = {
      ...s,
      lo_codes: [
        ...s.lo_codes.filter((c) => lo_codes.includes(c)),
        ...lo_codes.filter((c) => !s.lo_codes.includes(c)),
      ],
      // The backend queues the continuation itself for a chapter that has run: the partner never runs it again.
      state: s.state === "registered" ? s.state : ("queued" as const),
      outcome: {
        next_step:
          s.state === "registered" ? ("start" as const) : ("wait" as const),
        findings: [],
        can_run_again: s.state === "registered",
        run_again_blocked:
          s.state === "registered" ? null : ("already_running" as const),
      },
    };
    store.set(s.source_id, next);
    return HttpResponse.json(store.get(next.source_id) ?? next);
  }),

  // Mirrors the backend: answer a pending cut only; including the pages widens the range and queues a re-run.
  http.put(`${SOURCES}/:id/excluded-pages`, async ({ params, request }) => {
    const s = store.get(String(params.id));
    if (!s) return notFound();
    const cut = s.excluded_pages;
    if (!cut || cut.status !== "pending")
      return conflict(
        "This chapter has no left-out pages waiting for an answer.",
      );
    const { decision } = (await request.json()) as {
      decision: "confirm" | "include";
    };
    if (decision === "confirm") {
      store.set(s.source_id, {
        ...s,
        excluded_pages: { ...cut, status: "confirmed" },
      });
    } else {
      if (!STARTABLE.has(s.state))
        return conflict(
          `The pages can be added back once this chapter is no longer ${s.state}.`,
        );
      store.set(s.source_id, {
        ...s,
        state: "queued",
        chapter: { ...s.chapter, last_pdf_page: cut.last_page },
        excluded_pages: { ...cut, status: "included" },
      });
    }
    return HttpResponse.json(store.get(s.source_id));
  }),

  http.get(`${SOURCES}/:id/reconciliation`, ({ params }) => {
    const q = questions.get(String(params.id));
    return q
      ? HttpResponse.json(q)
      : HttpResponse.json(
          { message: "This chapter has no questions waiting." },
          { status: 404 },
        );
  }),

  // Mirrors the backend's rules: `novel`, `same_as` an offered concept of this chapter, or `match` an offered published one.
  http.put(`${SOURCES}/:id/reconciliation`, async ({ params, request }) => {
    const q = questions.get(String(params.id));
    if (!q) return conflict("This chapter has no questions waiting.");
    const { decisions } = (await request.json()) as {
      decisions: Record<string, RecordedAnswer>;
    };
    lastAnswers = decisions;
    for (const [key, answer] of Object.entries(decisions)) {
      const question = q.questions.find((x) => x.key === key);
      if (!question)
        return HttpResponse.json(
          {
            message: `There is no question about ${key} in this chapter's last run.`,
          },
          { status: 422 },
        );
      if (!q.allowed_answers.includes(answer.decision)) {
        return HttpResponse.json(
          { message: "That answer is not allowed here." },
          { status: 422 },
        );
      }
      if (
        answer.decision === "match" &&
        !question.candidates.some(
          (c) =>
            c.where === "catalogue" && c.component_id === answer.component_id,
        )
      ) {
        return HttpResponse.json(
          {
            message: `Pick one of the published concepts offered for ${question.proposal.title}.`,
          },
          { status: 422 },
        );
      }
      if (
        answer.decision === "same_as" &&
        !question.candidates.some(
          (c) =>
            c.where === "this_chapter" &&
            c.proposal_key === answer.proposal_key,
        )
      ) {
        return HttpResponse.json(
          {
            message: `Pick one of the concepts of this chapter offered for ${question.proposal.title}.`,
          },
          { status: 422 },
        );
      }
    }
    const next = {
      ...q,
      questions: q.questions.map((x) =>
        decisions[x.key] ? { ...x, answer: decisions[x.key] } : x,
      ),
    };
    questions.set(String(params.id), next);
    return HttpResponse.json(next);
  }),

  http.get(`${SOURCES}/:id/authoring`, ({ params }) => {
    const id = String(params.id);
    const a = authoring.get(id);
    if (!a)
      return HttpResponse.json(
        { message: "This chapter has nothing to complete." },
        { status: 404 },
      );
    return HttpResponse.json(a);
  }),

  // Mirrors the backend's check: answers only for removed questions, added questions for a concept of their section.
  http.put(`${SOURCES}/:id/authoring`, async ({ params, request }) => {
    const id = String(params.id);
    const a = authoring.get(id);
    if (!a) return conflict("This chapter has nothing to complete.");
    const body = (await request.json()) as AuthoredQuestions;
    lastAuthored = body;
    for (const key of Object.keys(body.answers)) {
      if (!a.removed.some((r) => r.item_key === key)) {
        return HttpResponse.json(
          {
            message:
              "That printed question is not one this chapter's last run removed.",
          },
          { status: 422 },
        );
      }
    }
    for (const q of body.added) {
      if (
        a.concepts.find((c) => c.key === q.concept_key)?.section_key !==
        q.section_key
      ) {
        return HttpResponse.json(
          {
            message:
              "It must check a concept from its own part of the chapter.",
          },
          { status: 422 },
        );
      }
    }
    const next = {
      ...a,
      authored: body,
      authored_at: new Date().toISOString(),
    };
    authoring.set(id, next);
    const s = store.get(id);
    if (s?.outcome)
      store.set(id, {
        ...s,
        outcome: { ...s.outcome, can_run_again: true, run_again_blocked: null },
      });
    return HttpResponse.json(next);
  }),

  // The bank mirrors core's rules: a stale version is refused; a doubted question is never bulk-accepted; an edit returns it to draft.
  http.get(`${SOURCES}/:id/bank`, ({ params }) => {
    const b = banks.get(String(params.id));
    if (b) return HttpResponse.json(b);
    if (!store.has(String(params.id))) return notFound();
    const empty: BankPackage = {
      version: "a".repeat(64),
      findings: [],
      nodes: [],
      questions: [],
      runs: [],
      summary: {
        nodes: 0,
        questions: 0,
        accepted: 0,
        needs_attention: 0,
        draft_ready_nodes: 0,
        capability_gap_nodes: 0,
        incomplete_nodes: 0,
        concepts: { planned: 0, held: 0, not_planned: 0, capability_gap: 0 },
        approved_ready_nodes: 0,
        publishable_nodes: 0,
        open_issues: 0,
        authoring: null,
      },
    };
    return HttpResponse.json(empty);
  }),

  http.post(
    `${SOURCES}/:id/bank/questions/:qid/:decision`,
    async ({ params, request }) => {
      const b = banks.get(String(params.id));
      const q = b?.questions.find((x) => x.question_id === params.qid);
      if (!b || !q) return notFound();
      const body = (await request.json()) as { version: number };
      if (body.version !== q.version)
        return conflict(
          "This question changed since you opened it. Reload to see the latest version.",
        );
      q.state = params.decision === "accept" ? "accepted" : "rejected";
      q.version += 1;
      voidApproval(b);
      voidApproval(b);
      b.summary.accepted = b.questions.filter(
        (x) => x.state === "accepted",
      ).length;
      return HttpResponse.json(b);
    },
  ),

  http.put(
    `${SOURCES}/:id/bank/questions/:qid`,
    async ({ params, request }) => {
      const b = banks.get(String(params.id));
      const q = b?.questions.find((x) => x.question_id === params.qid);
      if (!b || !q) return notFound();
      const body = (await request.json()) as {
        version: number;
        question: BankPackage["questions"][number]["question"];
      };
      if (body.version !== q.version)
        return conflict(
          "This question changed since you opened it. Reload to see the latest version.",
        );
      Object.assign(q, {
        question: body.question,
        state: "draft",
        version: q.version + 1,
        revision: q.revision + 1,
        verification: "unverified",
      });
      voidApproval(b);
      voidApproval(b);
      b.summary.accepted = b.questions.filter(
        (x) => x.state === "accepted",
      ).length;
      return HttpResponse.json(b);
    },
  ),

  http.post(`${SOURCES}/:id/bank/accept`, async ({ params, request }) => {
    const b = banks.get(String(params.id));
    if (!b) return notFound();
    const { items } = (await request.json()) as {
      items: { question_id: string; version: number }[];
    };
    const skipped: string[] = [];
    for (const item of items) {
      const q = b.questions.find((x) => x.question_id === item.question_id);
      if (!q) continue;
      if (
        q.verification === "needs_partner_check" ||
        q.verification === "unverified"
      )
        skipped.push(q.question_id);
      else if (q.version === item.version)
        Object.assign(q, { state: "accepted", version: q.version + 1 });
    }
    voidApproval(b);
    b.summary.accepted = b.questions.filter(
      (x) => x.state === "accepted",
    ).length;
    return HttpResponse.json({ ...b, skipped, stale: [] });
  }),

  http.post(`${SOURCES}/:id/bank/refill`, ({ params }) => {
    const b = banks.get(String(params.id));
    if (!b) return notFound();
    b.runs = [
      {
        run_id: `r${b.runs.length + 1}`,
        scope: "node",
        section_key: null,
        state: "queued",
        spent_usd: 0,
        detail: null,
        nodes: [],
        created_at: new Date().toISOString(),
      },
      ...b.runs,
    ];
    return HttpResponse.json(b, { status: 202 });
  }),

  http.post(`${SOURCES}/:id/bank/approve`, async ({ params, request }) => {
    const b = banks.get(String(params.id));
    if (!b) return notFound();
    const body = (await request.json()) as { version: string };
    if (body.version !== b.version)
      return conflict("The package changed. Reload before approving.");
    if (!b.summary.accepted)
      return conflict("Accept at least one question first.");
    b.approval = {
      approved: true,
      coverage_ready: b.summary.publishable_nodes === b.summary.nodes,
      approved_at: new Date().toISOString(),
    };
    return HttpResponse.json(b, { status: 202 });
  }),

  http.get(`${SOURCES}/:id/release`, ({ params }) => {
    if (!store.has(String(params.id))) return notFound();
    const r = releases.get(String(params.id));
    return r
      ? HttpResponse.json(r)
      : HttpResponse.json(
          {
            message:
              "This chapter has no release to review yet. A run that ends ready is sent for review automatically.",
          },
          { status: 404 },
        );
  }),

  // Mirrors the backend: each decision is recorded on its own, bound to the content hash shown.
  http.post(`${SOURCES}/:id/release/decisions`, async ({ params, request }) => {
    const r = releases.get(String(params.id));
    if (!r) return notFound();
    const { decisions } = (await request.json()) as {
      decisions: ReleaseDecision[];
    };
    lastReleaseDecisions = decisions;
    const results = decisions.map((d) => {
      const p = r.proposals.find((x) => x.id === d.proposal_id);
      if (!p)
        return {
          proposal_id: d.proposal_id,
          recorded: false,
          error: "not a proposal of this batch",
        };
      if (p.content_hash !== d.content_hash)
        return {
          proposal_id: d.proposal_id,
          recorded: false,
          error: "content changed since it was reviewed",
        };
      // a question accepted in question review is still pending in the backend: the partner may reject it
      if (
        p.state !== "pending" &&
        !(p.accepted_in_bank && d.decision === "reject")
      )
        return {
          proposal_id: d.proposal_id,
          recorded: false,
          error: "already decided",
        };
      p.state = d.decision === "accept" ? "accepted" : "rejected";
      return { proposal_id: d.proposal_id, recorded: true, error: null };
    });
    const counts: Record<string, number> = {};
    for (const p of r.proposals) counts[p.state] = (counts[p.state] ?? 0) + 1;
    r.release.proposals = counts;
    return HttpResponse.json(results);
  }),

  http.post(`${SOURCES}/:id/release/publish`, async ({ params, request }) => {
    const r = releases.get(String(params.id));
    if (!r) return notFound();
    const { artifact_hash, acknowledge_open_redraws } =
      (await request.json()) as {
        artifact_hash: string;
        acknowledge_open_redraws?: boolean;
      };
    // Mirrors the backend: open redraws ask first (409 `redraws_open`), until the partner says to publish anyway.
    const open = r.visual_review?.redraws;
    if (open && open.open > 0 && !acknowledge_open_redraws) {
      return HttpResponse.json(
        {
          error_code: "CORE_3106",
          message: "The request is invalid.",
          request_id: "req-synthetic",
          details: {
            reason: "redraws_open",
            detail: "SYNTHETIC",
            queued: open.queued,
            drawing: open.drawing,
            ready: open.ready,
          },
        },
        { status: 409 },
      );
    }
    if (r.proposals.some((p) => p.state !== "accepted")) {
      return HttpResponse.json(
        {
          message: "every proposal needs a human acceptance before publication",
        },
        { status: 409 },
      );
    }
    if (artifact_hash !== r.release.artifact_hash)
      return HttpResponse.json(
        { message: "artifact hash mismatch" },
        { status: 409 },
      );
    r.release.state = "published";
    return HttpResponse.json({
      batch_id: r.release.batch_id,
      state: "published",
    });
  }),

  http.get(`${SOURCES}/:id/report`, ({ params }) => {
    if (!store.has(String(params.id))) return notFound();
    const text = reports.get(String(params.id));
    return text === undefined
      ? HttpResponse.json(
          { message: "This chapter has no report yet." },
          { status: 404 },
        )
      : new HttpResponse(text, {
          headers: { "content-type": "text/plain; charset=utf-8" },
        });
  }),

  http.get(`${SOURCES}/:id/pdf`, ({ params }) =>
    store.has(String(params.id))
      ? new HttpResponse("%PDF-SYNTHETIC", {
          headers: { "content-type": "application/pdf" },
        })
      : notFound(),
  ),
];
