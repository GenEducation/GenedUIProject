"use client";

/**
 * Dev-only harness for the partner registry's ingestion progress. Mounts the real SubjectRegistry with
 * `GET /v1/sources` answered from fixtures (no auth, no backend): one chapter's run advances through the stages
 * in about a minute, one is queued, one has just started and not reported yet, one is ready. 404s in production.
 */
import { useEffect, useState } from "react";
import { SubjectRegistry } from "@/features/partner/components/SubjectRegistry";
import type { BankPackage, IngestionCount, IngestionStage, SourceView } from "@/features/partner/types/sources";
import { lessonServer } from "./lessonFixture";
import { REVIEW_AUTHORING, REVIEW_ID, addedFor, deviceReview, finishStepThree, numberPlayVisuals, releasedBank, reviewBank, settle, shorten } from "./reviewFixture";

// Stage shares as the backend weighs them (gened_ingestion.progress.STAGES).
const STAGES: [IngestionStage, number, number][] = [
  ["render", 2, 0],
  ["read_pages", 34, 36],
  ["components", 7, 0],
  ["reconcile", 2, 0],
  ["questions", 11, 0],
  ["figures", 4, 0],
  ["lesson", 2, 0],
  ["visuals", 36, 12],
  ["submit", 2, 0],
];
const RUN_MS = 60_000;

// What each finished stage hands on (gened_ingestion.pipeline.run), as SYNTHETIC numbers.
const COUNTS_AFTER: Partial<Record<IngestionStage, Partial<Record<IngestionCount, number>>>> = {
  render: { pages: 36 },
  read_pages: { unreadable_pages: 1, model_calls: 36 },
  components: { components: 9, model_calls: 44 },
  reconcile: { components_new: 7, components_matched: 2 },
  questions: { questions: 41, questions_computed: 12, question_variants: 6, questions_skipped: 2, questions_removed: 1, misconceptions: 5, model_calls: 96 },
  figures: { figure_groups: 8, model_calls: 104 },
  lesson: { lesson_nodes: 22, plan_steps: 18, questions_held: 3, violations: 0, warnings: 2 },
};

/** Where a run that started `startedAt` would be now, shaped like the backend's report. */
function progressAt(startedAt: number) {
  const f = Math.min(0.995, (Date.now() - startedAt) / RUN_MS);
  let before = 0;
  for (let i = 0; i < STAGES.length; i++) {
    const [stage, share, total] = STAGES[i];
    if (f * 100 < before + share || i === STAGES.length - 1) {
      const within = Math.max(0, Math.min(1, (f * 100 - before) / share));
      const reached = STAGES.slice(0, i + 1);
      let at = 0;
      const stage_started_at = Object.fromEntries(reached.map(([name, s]) => {
        const when = new Date(startedAt + (at / 100) * RUN_MS).toISOString();
        at += s;
        return [name, when];
      }));
      const counts = Object.assign({}, ...reached.slice(0, -1).map(([name]) => COUNTS_AFTER[name] ?? {}));
      return {
        stage, step: i + 1, steps: STAGES.length,
        done: total ? Math.floor(within * total) : 0, total,
        percent: Math.round(f * 1000) / 10,
        updated_at: new Date().toISOString(),
        counts, stage_started_at,
      };
    }
    before += share;
  }
  return null;
}

function source(n: number, title: string, over: Partial<SourceView>): SourceView {
  const at = new Date(Date.UTC(2026, 9, 13, 9, n)).toISOString();
  return {
    source_id: `preview-${n}`, board: "CBSE", publisher: "ncert", subject: "Mathematics", grade: 6,
    book_title: "Ganita Prakash", edition_label: "2024", chapter: { ordinal: n, title, first_pdf_page: 1, last_pdf_page: 36 },
    pdf_file_name: "chapter.pdf", page_count: 36, strand: "number", lo_codes: [], state: "ready", detail: null,
    partner_state: "ready_to_publish", partner_actions: ["publish"], partner_sections: [],
    visuals: null, has_report: false, questions: 0, progress: null, queued_at: null, finished_at: null,
    created_at: at, updated_at: at, ...over,
  };
}

export default function PartnerIngestionHarness() {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const startedAt = Date.now();
    const real = window.fetch.bind(window);
    // The chapter in review: its bank lives here, and Zoovi "finishes" step 3 about 20 s after the popup first asks for it.
    const bank: BankPackage = reviewBank();
    // Number Play, released: its device review and bank, for the Device review popup.
    const released: BankPackage = settle(releasedBank());
    const visuals = numberPlayVisuals();
    const stopped = new Set<string>();
    // Chapters reviewed as one lesson: one ready, one live, one being prepared. Changes come back after 8 s.
    const lessons = { "preview-20": lessonServer("preview-20", "ready", 8_000), "preview-21": lessonServer("preview-21", "live", 8_000) };
    let bankOpenedAt = 0;
    let stepThreeDone = false;
    let authoring = REVIEW_AUTHORING;
    window.fetch = async (input, init) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
      const api = process.env.NEXT_PUBLIC_API_URL;
      if (!api || !url.startsWith(api)) return real(input, init);
      await new Promise((r) => setTimeout(r, 200));
      const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: { "Content-Type": "application/json" } });
      const path = new URL(url).pathname;
      const method = (init?.method ?? "GET").toUpperCase();
      if (path.endsWith("/device-review"))
        return json(path.includes(`/${REVIEW_ID}/`) ? deviceReview(settle(bank)) : deviceReview(released, visuals.pictures()));
      for (const [id, lesson] of Object.entries(lessons)) {
        if (!path.includes(`/${id}/`)) continue;
        const got = lesson.answer(path, method, new Headers(init?.headers), init?.body ? JSON.parse(String(init.body)) : null);
        if (got) return new Response(JSON.stringify(got[1]), { status: got[0], headers: { "Content-Type": "application/json" } });
      }
      // The visual review of Number Play.
      if (path.endsWith("/v1/visuals/redraws")) return json([]);
      if (path.endsWith("/v1/visuals/candidates") || path.endsWith("/v1/visuals/library")) {
        const q = new URL(url).searchParams;
        const sid = q.get("source_id");
        return json(!sid || sid === "preview-3" ? visuals.list(path.endsWith("/library") ? "accepted" : (q.get("state") ?? "pending")) : []);
      }
      const visualPath = /\/v1\/visuals\/candidates\/([^/]+)(?:\/(device-readable|decision))?$/.exec(path);
      if (visualPath) {
        const [, id, action] = visualPath;
        if (action === "device-readable") {
          visuals.markReadable(id);
          return new Response(null, { status: 204 });
        }
        if (action === "decision") {
          const body = JSON.parse(String(init?.body ?? "{}"));
          visuals.decide(id, body.decision === "accept");
          return json({ id, state: body.decision === "accept" ? "accepted" : "rejected", regeneration_id: null });
        }
        const v = visuals.get(id);
        return v ? json(v) : new Response(JSON.stringify({ message: "Not found" }), { status: 404 });
      }
      if (path.endsWith("/preview-3/bank") && method === "GET") return json(released);
      if (path.includes(`/${REVIEW_ID}/`)) {
        const body = init?.body ? JSON.parse(String(init.body)) : null;
        if (path.endsWith("/authoring")) {
          if (method === "PUT") authoring = { ...authoring, authored: body, authored_at: new Date().toISOString() };
          return json(authoring);
        }
        if (path.endsWith("/bank")) {
          bankOpenedAt ||= Date.now();
          if (!stepThreeDone && Date.now() - bankOpenedAt > 20_000) {
            finishStepThree(bank);
            stepThreeDone = true;
          }
          // A question request "finishes" after 8 s with two new drafts for its step.
          for (const r of bank.runs) {
            if (r.state !== "running" || !r.section_key || Date.now() - Date.parse(r.created_at) < 8_000) continue;
            r.state = "ready";
            const n = bank.questions.length;
            bank.questions.push(...addedFor(r.section_key, n));
          }
          return json(settle(bank));
        }
        const decision = /\/bank\/questions\/([^/]+)\/(accept|reject)$/.exec(path);
        if (decision) {
          const q = bank.questions.find((x) => x.question_id === decision[1]);
          if (q) Object.assign(q, { state: decision[2] === "accept" ? "accepted" : "rejected", version: q.version + 1 });
          return json(settle(bank));
        }
        if (path.endsWith("/bank/accept")) {
          for (const item of body.items as { question_id: string }[]) {
            const q = bank.questions.find((x) => x.question_id === item.question_id);
            if (q) Object.assign(q, { state: "accepted", version: q.version + 1 });
          }
          return json({ ...settle(bank), skipped: [], stale: [] });
        }
        if (path.endsWith("/bank/questions") && method === "POST") {
          // The partner's own question: a draft until accepted (the review accepts it at once).
          const body0 = body.question;
          bank.questions.push({
            question_id: body0.body.id, section_key: body0.body.section_key, concept_key: body0.body.concept_key, state: "draft",
            version: 1, revision: 1, origin: "partner", verification: "unverified", concept_in_chapter: true, question: body0,
          }); // prettier-ignore
          return json(settle(bank));
        }
        const shortening = /\/bank\/questions\/([^/]+)\/shorten$/.exec(path);
        if (shortening) return json(shorten(settle(bank), shortening[1]));
        const editing = /\/bank\/questions\/([^/]+)$/.exec(path);
        if (editing && method === "PUT") {
          const q = bank.questions.find((x) => x.question_id === editing[1]);
          if (q) Object.assign(q, { question: body.question, state: "draft", version: q.version + 1, revision: q.revision + 1 });
          return json(settle(bank));
        }
        if (path.endsWith("/bank/refill")) {
          bank.runs = [{ run_id: `r${bank.runs.length + 9}`, scope: "node", section_key: body.section_key, state: "running", spent_usd: 0,
                         detail: null, nodes: [], created_at: new Date().toISOString() }, ...bank.runs]; // prettier-ignore
          return json(settle(bank));
        }
        if (path.endsWith("/bank/approve")) {
          bank.approval = { approved: true, coverage_ready: true, approved_at: new Date().toISOString() };
          return json(bank);
        }
      }
      // The redraw summary is a list, one entry per chapter with redraws: none here.
      if (path.endsWith("/summary")) return json([]);
      // The chapter list, with Stop and Continue played: a stopped chapter waits on the partner to continue it.
      const lessonRow = (n: 20 | 21, title: string): SourceView => {
        const status = lessons[`preview-${n}`].status();
        const state = status === "ready_for_review" ? "ready_to_publish" : status === "preparing" ? "working" : "live";
        return source(n, title, { partner_status: status, partner_state: state, partner_actions: state === "ready_to_publish" ? ["publish"] : [] });
      };
      const listed = (): SourceView[] => ([
          lessonRow(20, "Rhythms of Nature"),
          lessonRow(21, "Our Changing Sky"),
          source(22, "The World of Plants", { state: "running", partner_status: "preparing", partner_state: "working", partner_actions: [], progress: progressAt(startedAt) }),
          source(23, "Water Around Us", { state: "ready", partner_status: "taking_longer", partner_state: "working", partner_actions: [] }),
          source(4, "Fractions", { state: "running", partner_state: "working", partner_actions: [], progress: progressAt(startedAt), created_at: new Date(startedAt - 90_000).toISOString(), queued_at: new Date(startedAt - 30_000).toISOString(), started_at: new Date(startedAt).toISOString() }),
          source(5, "Playing with Constructions", { state: "running", partner_state: "working", partner_actions: [] }),
          source(6, "Symmetry", { state: "queued", partner_state: "working", partner_actions: [], queued_at: new Date().toISOString() }),
          // The chapter in review: its questions wait on the partner.
          source(7, "Fractions (in review)", { state: "ready", partner_state: "needs_you", partner_actions: ["approve_questions"] }),
          // One chapter in each other state, so every row can be seen.
          source(8, "Data Handling", { lo_codes: ["CBSE-G6-MATH-DH-01", "CBSE-G6-MATH-DH-02"], state: "ready", partner_state: "needs_you", partner_actions: ["outcome_check", "review_pictures", "fix_edition_label"] }),
          source(9, "Patterns in Mathematics", { state: "stopped" as SourceView["state"], partner_state: "needs_you", partner_actions: ["resume"] }),
          source(10, "Lines and Angles", { state: "ready", partner_state: "gened_problem", partner_actions: [] }),
          source(11, "Prime Time", { state: "ready", partner_state: "live", partner_actions: [], release: { batch_id: "live-batch", state: "published", staged_at: "2026-10-01T08:00:00Z", published_at: "2026-10-02T08:00:00Z" } }),
          source(3, "Number Play", {
            state: "ready", has_report: true, visuals: { submitted: 12 },
            created_at: "2026-10-13T07:58:00Z", queued_at: "2026-10-13T08:00:00Z", started_at: "2026-10-13T08:01:00Z", finished_at: "2026-10-13T08:39:00Z",
            progress: {
              stage: "submit", step: 9, steps: 9, done: 1, total: 1, percent: 100, updated_at: "2026-10-13T08:39:00Z",
              counts: Object.assign({}, ...Object.values(COUNTS_AFTER)),
              stage_started_at: { render: "2026-10-13T08:01:00Z", submit: "2026-10-13T08:38:00Z" },
            },
            release: { batch_id: "preview-batch", state: "ready", staged_at: "2026-10-13T08:39:30Z", published_at: null },
          }),
        ]).map((x) =>
        stopped.has(x.source_id) ? { ...x, state: "stopped" as SourceView["state"], partner_state: "needs_you", partner_actions: ["resume"] } : x,
      );
      // Data Handling's outcome check: one outcome found, two topics outside the chosen outcomes, one section.
      if (path.endsWith("/preview-8/outcome-check") && method === "GET")
        return json({
          pending: true,
          found: [{ lo_code: "CBSE-G6-MATH-DH-01", name: "SYNTHETIC: Reads a pictograph", page: 3, quote: "SYNTHETIC: Each picture stands for 5 children.", concept: "Pictographs" }],
          not_found: [{ lo_code: "CBSE-G6-MATH-DH-02", name: null, reason: "SYNTHETIC: no page of this chapter draws a bar graph.", kept_pages: [], still_not_found: false }],
          also_taught: [
            { key: "s1:tally", title: "SYNTHETIC: Tally marks", section_key: "s1", suggested_lo_code: "CBSE-G6-MATH-DH-04", supporting: false },
            { key: "s2:family", title: "SYNTHETIC: Identify family relationships", section_key: "s2", suggested_lo_code: null, supporting: false },
          ],
          supporting_sections: [{ section_key: "s2", title: "SYNTHETIC: A family survey", concept_keys: ["s2:family"], choice: null }],
        }); // prettier-ignore
      // Confirming the outcome check: GenEd carries on (here: the chapter goes back to working).
      if (path.endsWith("/preview-8/outcome-check") && method === "POST") {
        const item = listed().find((x) => x.source_id === "preview-8")!;
        return json({ ...item, state: "running", partner_state: "working", partner_actions: [] });
      }
      // The outcomes of the chapter's board, subject and grade, so the check shows names rather than codes.
      if (path.endsWith("/v1/sources/learning-outcomes"))
        return json([
          ["CBSE-G6-MATH-DH-01", "SYNTHETIC: Reads a pictograph"],
          ["CBSE-G6-MATH-DH-02", "SYNTHETIC: Draws and reads a bar graph"],
          ["CBSE-G6-MATH-DH-04", "SYNTHETIC: Records data with tally marks"],
        ].map(([code, name]) => ({ code, name, competency_code: "C", competency_name: "SYNTHETIC" })));
      const one = /\/v1\/sources\/(preview-\d+)(\/stop|\/ingestions)?$/.exec(path);
      if (one) {
        const [, id, act] = one;
        if (act === "/stop") stopped.add(id);
        if (act === "/ingestions") stopped.delete(id);
        const item = listed().find((x) => x.source_id === id);
        return item ? json(item) : new Response(JSON.stringify({ message: "Not found" }), { status: 404 });
      }
      if (path.endsWith("/v1/sources")) {
        const items = listed();
        return json({ items, total_count: items.length, limit: 20, offset: 0 });
      }
      return json(url.includes("strands") ? [] : { items: [], total_count: 0, limit: 20, offset: 0 });
    };
    // eslint-disable-next-line react-hooks/set-state-in-effect -- mount the registry only once the fixtures answer
    setReady(true);
    return () => {
      window.fetch = real;
    };
  }, []);

  if (process.env.NODE_ENV === "production") return null;
  return <div className="min-h-screen bg-[#F7F4EA] p-4 md:p-8">{ready && <SubjectRegistry onUploadClick={() => {}} />}</div>;
}
