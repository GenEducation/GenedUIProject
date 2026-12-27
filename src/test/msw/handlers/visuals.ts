import { http, HttpResponse } from "msw";
import type {
  CandidateState,
  ReasonCode,
  RedrawItem,
  RedrawState,
  VisualReviewSummary,
  VisualCrop,
  VisualDecisionIn,
  VisualDetail,
  VisualRecropIn,
  VisualRegenerateIn,
  VisualSummary,
} from "@/features/partner/types/visuals";

const BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:0/test-api";
const VISUALS = `${BASE}/v1/visuals`;

/**
 * SYNTHETIC visual-library fixture. Every title, caption and passage is
 * labelled SYNTHETIC: the backend's rule is no invented curriculum content,
 * not even in UI fixtures.
 */
export const SYNTHETIC_SOURCE = "synthetic-source-g6-ch1";
export const SYNTHETIC_SUBJECT = "Mathematics";
export const SYNTHETIC_GRADE = 6;

let seq = 0;

export function makeVisual(overrides: Partial<VisualDetail> = {}): VisualDetail {
  seq += 1;
  const id = overrides.id ?? `vis-${seq}`;
  return {
    id,
    kind: "node",
    origin: "drawn",
    content_hash: `hash-${id}`,
    component_id: `cmp-${seq}`,
    source_id: SYNTHETIC_SOURCE,
    subject: SYNTHETIC_SUBJECT,
    grade: SYNTHETIC_GRADE,
    chapter: "SYNTHETIC chapter",
    title: `SYNTHETIC shape ${seq}`,
    image_sha256: `sha-${id}`,
    width: 1600,
    height: 1200,
    state: "pending",
    parent_id: null,
    // Newest first in lists: later fixtures get later timestamps.
    created_at: new Date(Date.UTC(2026, 0, 1, 0, seq)).toISOString(),
    critique: { passes: true, problems: [] },
    image_url: `/v1/visual-images/${id}?exp=1&sig=synthetic`,
    concept: {
      component_id: `cmp-${seq}`,
      source_id: SYNTHETIC_SOURCE,
      subject: SYNTHETIC_SUBJECT,
      grade: SYNTHETIC_GRADE,
      chapter: "SYNTHETIC chapter",
      section_title: "SYNTHETIC section",
      title: `SYNTHETIC concept ${seq}`,
      definition: "SYNTHETIC definition text.",
      passages: [
        { ref: "p1", text: "SYNTHETIC passage one." },
        { ref: "p2", text: "SYNTHETIC passage two." },
      ],
      figure_descriptions: [],
      feedback: null,
    },
    spec: {
      title: `SYNTHETIC shape ${seq}`,
      purpose: "SYNTHETIC purpose",
      layout: "SYNTHETIC layout",
      caption: "SYNTHETIC caption",
      objects: [],
      texts: [],
      source_refs: ["p1"],
      checklist: ["SYNTHETIC checklist item"],
    },
    checks: {},
    provenance: {},
    decision: null,
    regeneration: null,
    family: [],
    ...overrides,
  };
}

/** A SYNTHETIC textbook figure offered as its crop: no spec, its pages recorded unless `pages` is null. */
export function makeCrop(overrides: Partial<VisualDetail> = {}, pages: VisualCrop | null = SYNTHETIC_CROP): VisualDetail {
  const v = makeVisual({ kind: "figure", origin: "textbook_crop", spec: null, ...overrides });
  if (pages) crops.set(v.id, structuredClone(pages));
  return v;
}

/** One SYNTHETIC page, 800 × 1200, with the figure's crop at a tenth to a half of its height. */
export const SYNTHETIC_CROP: VisualCrop = {
  pages: [{ page: 12, width: 800, height: 1200, image_url: "/v1/visual-pages/page-12?exp=1&sig=synthetic" }],
  boxes: [{ page: 12, box: [100, 100, 500, 900] }],
};

const store = new Map<string, VisualDetail>();
const crops = new Map<string, VisualCrop>();
/** How a queued regeneration ends when the detail is polled: each GET advances it one step. */
let regenOutcome: "done" | "failed" = "done";

export const visualsFixture = {
  /**
   * Pass a factory, not an array, so `makeVisual` numbering restarts at 1
   * (`vis-1`, "SYNTHETIC shape 1", ...) in every test.
   */
  reset(build?: () => VisualDetail[]) {
    store.clear();
    crops.clear();
    seq = 0;
    regenOutcome = "done";
    const initial = build?.() ?? [
      makeVisual({ critique: { passes: false, problems: ["SYNTHETIC problem: label overlaps"] } }),
      makeVisual({ parent_id: "vis-old" }),
      makeVisual({ state: "accepted" }),
    ];
    for (const v of initial) store.set(v.id, v);
  },
  get: (id: string) => store.get(id),
  set: (v: VisualDetail) => void store.set(v.id, v),
  all: () => [...store.values()],
  setRegenOutcome: (outcome: "done" | "failed") => void (regenOutcome = outcome),
  /** The redraw asked for this visual ends now, without anyone reading its detail. */
  finishRedraw(id: string, outcome: "done" | "failed" = "done") {
    const v = store.get(id);
    if (!v?.regeneration) throw new Error(`no redraw was asked for ${id}`);
    v.regeneration.state = "claimed";
    regenOutcome = outcome;
    advanceRegeneration(v);
    return v.regeneration.result_candidate_id;
  },
};

visualsFixture.reset();

function summary(v: VisualDetail): VisualSummary {
  return {
    id: v.id,
    kind: v.kind,
    origin: v.origin,
    content_hash: v.content_hash,
    component_id: v.component_id,
    source_id: v.source_id,
    subject: v.subject,
    grade: v.grade,
    chapter: v.chapter,
    node_title: v.node_title,
    title: v.title,
    caption: v.spec?.caption ?? null,
    image_sha256: v.image_sha256,
    width: v.width,
    height: v.height,
    state: v.state,
    parent_id: v.parent_id,
    created_at: v.created_at,
    critique: v.critique,
    image_url: v.image_url,
  };
}

/** Row order `(created_at, id)`, as the backend's tuple comparison and `ORDER BY created_at DESC, id DESC`. */
const byKey = (a: { created_at: string; id: string }, b: { created_at: string; id: string }) =>
  a.created_at !== b.created_at ? (a.created_at < b.created_at ? -1 : 1) : a.id < b.id ? -1 : a.id > b.id ? 1 : 0;

function list(url: URL, forceState?: CandidateState) {
  const q = url.searchParams;
  const state = forceState ?? (q.get("state") as CandidateState | null) ?? "pending";
  const limit = Number(q.get("limit") ?? 50);
  const before = q.get("before");
  const beforeId = q.get("before_id");
  const items = visualsFixture
    .all()
    .filter((v) => v.state === state)
    .filter((v) => !q.get("source_id") || v.source_id === q.get("source_id"))
    .filter((v) => !q.get("subject") || v.subject === q.get("subject"))
    .filter((v) => !q.get("grade") || v.grade === Number(q.get("grade")))
    .filter((v) => {
      if (!before) return true;
      return beforeId ? byKey(v, { created_at: before, id: beforeId }) < 0 : v.created_at < before;
    })
    .sort((a, b) => byKey(b, a))
    .slice(0, limit);
  return HttpResponse.json(items.map(summary));
}

const conflict = (message: string) =>
  HttpResponse.json({ error_code: "VIS_409", message, request_id: "req-synthetic" }, { status: 409 });

function startRegeneration(v: VisualDetail) {
  v.regeneration = {
    id: `regen-${v.id}`,
    state: "queued",
    attempts: (v.regeneration?.attempts ?? 0) + 1,
    result_candidate_id: null,
    error: null,
    created_at: new Date().toISOString(),
    finished_at: null,
  };
  return v.regeneration.id;
}

/** queued → claimed → done/failed, one step per detail read. */
function advanceRegeneration(v: VisualDetail) {
  const r = v.regeneration;
  if (!r) return;
  if (r.state === "queued") r.state = "claimed";
  else if (r.state === "claimed") {
    r.finished_at = new Date().toISOString();
    if (regenOutcome === "failed") {
      r.state = "failed";
      r.error = "SYNTHETIC: the drawing could not be rendered.";
    } else {
      // As the backend: the new visual is the same target's, so it belongs to the same chapter and step.
      const next = makeVisual({ parent_id: v.id, source_id: v.source_id, kind: v.kind, node_title: v.node_title, concept: { ...v.concept, feedback: null } });
      store.set(next.id, next);
      r.state = "done";
      r.result_candidate_id = next.id;
    }
  }
}

function redrawState(v: VisualDetail): RedrawState | null {
  const r = v.regeneration;
  if (!r) return null;
  if (r.state === "queued" || r.state === "failed") return r.state;
  if (r.state === "claimed") return "drawing";
  const result = r.result_candidate_id ? store.get(r.result_candidate_id) : undefined;
  return result && result.state !== "pending" ? "reviewed" : "ready";
}

function redrawItems(sourceIds: string[]): RedrawItem[] {
  return visualsFixture
    .all()
    .filter((v) => sourceIds.includes(v.source_id) && v.regeneration)
    .map((v) => ({
      id: v.regeneration!.id,
      candidate_id: v.id,
      source_id: v.source_id,
      kind: v.kind as RedrawItem["kind"],
      target_key: `teach:${v.id}`,
      title: v.title,
      state: redrawState(v)!,
      attempts: v.regeneration!.attempts,
      requested_at: v.regeneration!.created_at,
      finished_at: v.regeneration!.finished_at,
      result_candidate_id: v.regeneration!.result_candidate_id,
      failure: v.regeneration!.state === "failed" ? "render_crashed" : null,
      image_url: v.image_url,
    }))
    .sort((a, b) => (a.requested_at < b.requested_at ? 1 : -1));
}

/** The backend's tally, approximated on the fixture: a visual replaced by a redraw counts through its new version. */
function reviewSummary(sourceId: string): VisualReviewSummary {
  const visuals = visualsFixture.all().filter((v) => v.source_id === sourceId);
  const replaced = new Set(visuals.map((v) => v.regeneration?.result_candidate_id && v.id).filter(Boolean));
  const slots = visuals.filter((v) => !replaced.has(v.id));
  const count = (state: CandidateState) => slots.filter((v) => v.state === state).length;
  const targets = { to_review: count("pending"), accepted: count("accepted"), rejected: count("rejected"), reviewed: 0, total: 0 };
  targets.reviewed = targets.accepted + targets.rejected;
  targets.total = targets.reviewed + targets.to_review;
  const redraws = { queued: 0, drawing: 0, ready: 0, reviewed: 0, failed: 0, total: 0, open: 0 };
  for (const item of redrawItems([sourceId])) redraws[item.state] += 1;
  redraws.total = redraws.queued + redraws.drawing + redraws.ready + redraws.reviewed + redraws.failed;
  redraws.open = redraws.queued + redraws.drawing + redraws.ready;
  return { source_id: sourceId, targets, redraws, all_ready: redraws.total > 0 && redraws.queued + redraws.drawing === 0 };
}

export const visualsHandlers = [
  http.get(`${VISUALS}/summary`, ({ request }) => {
    const ids = new URL(request.url).searchParams.getAll("source_id");
    return HttpResponse.json(ids.map(reviewSummary));
  }),
  http.get(`${VISUALS}/redraws`, ({ request }) => {
    const q = new URL(request.url).searchParams;
    const state = q.get("state");
    return HttpResponse.json(redrawItems(q.getAll("source_id")).filter((r) => !state || r.state === state));
  }),

  http.get(`${VISUALS}/candidates`, ({ request }) => list(new URL(request.url))),
  http.get(`${VISUALS}/library`, ({ request }) => list(new URL(request.url), "accepted")),

  http.get(`${VISUALS}/candidates/:id`, ({ params }) => {
    const v = store.get(String(params.id));
    if (!v) return HttpResponse.json({ message: "Not found" }, { status: 404 });
    const snapshot = structuredClone(v);
    advanceRegeneration(v);
    return HttpResponse.json(snapshot);
  }),

  http.post(`${VISUALS}/candidates/:id/decision`, async ({ params, request }) => {
    const v = store.get(String(params.id));
    if (!v) return HttpResponse.json({ message: "Not found" }, { status: 404 });
    const body = (await request.json()) as VisualDecisionIn;
    if (v.state !== "pending") return conflict("This visual was already decided.");
    if (body.content_hash !== v.content_hash) return conflict("This visual changed since you opened it.");
    if (body.decision === "reject" && !body.reason_codes?.length) {
      return HttpResponse.json({ message: "Pick at least one reason." }, { status: 422 });
    }
    v.state = body.decision === "accept" ? "accepted" : "rejected";
    v.decision = {
      decision: body.decision,
      reason_codes: (body.reason_codes ?? []) as ReasonCode[],
      note: body.note ?? null,
      actor_role: "PARTNER",
      decided_at: new Date().toISOString(),
    };
    const regeneration_id = body.decision === "reject" && body.regenerate ? startRegeneration(v) : null;
    return HttpResponse.json({ id: v.id, state: v.state, regeneration_id });
  }),

  http.get(`${VISUALS}/candidates/:id/crop`, ({ params }) => {
    const v = store.get(String(params.id));
    if (!v) return HttpResponse.json({ message: "Not found" }, { status: 404 });
    const pages = crops.get(v.id);
    if (!pages) return conflict("This figure's textbook pages are not available yet.");
    return HttpResponse.json(pages);
  }),

  http.post(`${VISUALS}/candidates/:id/crop`, async ({ params, request }) => {
    const v = store.get(String(params.id));
    const pages = v && crops.get(v.id);
    if (!v || !pages) return HttpResponse.json({ message: "Not found" }, { status: 404 });
    const body = (await request.json()) as VisualRecropIn;
    if (body.content_hash !== v.content_hash) return conflict("This visual changed since you opened it.");
    const next = makeCrop({ parent_id: v.id, concept: v.concept }, { pages: pages.pages, boxes: body.boxes });
    store.set(next.id, next);
    if (v.state === "pending") {
      v.state = "rejected";
      v.decision = {
        decision: "reject",
        reason_codes: ["recropped"],
        note: null,
        actor_role: "PARTNER",
        decided_at: new Date().toISOString(),
      };
    }
    return HttpResponse.json({ id: next.id, created: true }, { status: 201 });
  }),

  http.post(`${VISUALS}/candidates/:id/regenerate`, async ({ params, request }) => {
    const v = store.get(String(params.id));
    if (!v) return HttpResponse.json({ message: "Not found" }, { status: 404 });
    const body = (await request.json()) as VisualRegenerateIn;
    if (v.state !== "rejected") return conflict("Only a rejected visual can be made again.");
    if (v.regeneration && v.regeneration.state !== "failed") return conflict("A new version is already on its way.");
    if (!body.reason_codes?.length) return HttpResponse.json({ message: "Pick at least one reason." }, { status: 422 });
    return HttpResponse.json({ regeneration_id: startRegeneration(v), state: "queued" }, { status: 202 });
  }),
];
