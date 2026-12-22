import { authFetch } from "@/utils/authFetch";
import type {
  RedrawItem,
  RedrawState,
  VisualCrop,
  VisualDecisionIn,
  VisualDecisionOut,
  VisualDetail,
  VisualListParams,
  VisualRecropIn,
  VisualRecropOut,
  VisualRegenerateIn,
  VisualRegenerateOut,
  VisualReviewSummary,
  VisualSummary,
} from "../types/visuals";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") || "";

const VISUALS_BASE = `${API_BASE_URL}/v1/visuals`;

function toQuery(params: VisualListParams = {}): string {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === "") continue;
    query.set(key, String(value));
  }
  const qs = query.toString();
  return qs ? `?${qs}` : "";
}

/**
 * The partner review calls for the visual library. Every route needs the
 * PARTNER role; the portal already sits behind `AuthGuard requiredRole="partner"`,
 * so a 403 here means a broken session and `authFetch`'s sign-out is right —
 * no `allow403`.
 *
 * No `response.ok` checks: `authFetch` throws `ApiRequestError` on any non-OK
 * response. A 409 (already decided, or the visual changed since it was shown)
 * is the expected, recoverable one — callers show `message` and reload.
 */
export const visualsService = {
  /** Newest first. Page with `before` = the last item's `created_at`. */
  listCandidates: async (
    params?: VisualListParams,
  ): Promise<VisualSummary[]> => {
    const response = await authFetch(
      `${VISUALS_BASE}/candidates${toQuery(params)}`,
    );
    return response.json();
  },

  /** Accept the pictures of one chapter the partner has just seen, each at the version shown. Accepted ones are skipped. */
  acceptAll: async (
    sourceId: string,
    visuals: Pick<VisualSummary, "id" | "content_hash">[],
  ): Promise<{ conflicts: { id: string; reason: string }[] }> => {
    const response = await authFetch(`${VISUALS_BASE}/decisions/accept-all`, {
      method: "POST",
      body: JSON.stringify({
        source_id: sourceId,
        items: visuals.map(({ id, content_hash }) => ({ id, content_hash })),
      }),
    });
    return response.json();
  },

  /** Accepted visuals only; `state` is ignored by the backend here. */
  listLibrary: async (
    params?: Omit<VisualListParams, "state" | "source_id">,
  ): Promise<VisualSummary[]> => {
    const response = await authFetch(
      `${VISUALS_BASE}/library${toQuery(params)}`,
    );
    return response.json();
  },

  getCandidate: async (id: string): Promise<VisualDetail> => {
    const response = await authFetch(
      `${VISUALS_BASE}/candidates/${encodeURIComponent(id)}`,
    );
    return response.json();
  },

  decide: async (
    id: string,
    body: VisualDecisionIn,
  ): Promise<VisualDecisionOut> => {
    const response = await authFetch(
      `${VISUALS_BASE}/candidates/${encodeURIComponent(id)}/decision`,
      {
        method: "POST",
        body: JSON.stringify(body),
      },
    );
    return response.json();
  },

  /** For a visual that is already rejected (no new version asked, or the last attempt failed). */
  regenerate: async (
    id: string,
    body: VisualRegenerateIn,
  ): Promise<VisualRegenerateOut> => {
    const response = await authFetch(
      `${VISUALS_BASE}/candidates/${encodeURIComponent(id)}/regenerate`,
      {
        method: "POST",
        body: JSON.stringify(body),
      },
    );
    return response.json();
  },

  /** Mark an accepted textbook crop readable on a touch device (ADR 0052 decision 10); idempotent. 409 for a drawn or
   * rejected visual. */
  markDeviceReadable: async (id: string): Promise<void> => {
    await authFetch(
      `${VISUALS_BASE}/candidates/${encodeURIComponent(id)}/device-readable`,
      { method: "POST" },
    );
  },

  /** A figure's textbook pages and current crop boxes; 409 when its pages were never recorded. */
  getCrop: async (id: string): Promise<VisualCrop> => {
    const response = await authFetch(
      `${VISUALS_BASE}/candidates/${encodeURIComponent(id)}/crop`,
    );
    return response.json();
  },

  /** Cut new boxes from the figure's pages: a new textbook crop to review. 409 when the visual changed. */
  recrop: async (
    id: string,
    body: VisualRecropIn,
  ): Promise<VisualRecropOut> => {
    const response = await authFetch(
      `${VISUALS_BASE}/candidates/${encodeURIComponent(id)}/crop`,
      {
        method: "POST",
        body: JSON.stringify(body),
      },
    );
    return response.json();
  },

  /**
   * Each chapter's review tally, in one call for the whole list (the backend
   * takes 1–100 chapters). A chapter the partner may not see is absent.
   */
  summary: async (sourceIds: string[]): Promise<VisualReviewSummary[]> => {
    if (sourceIds.length === 0) return [];
    const query = new URLSearchParams();
    for (const id of sourceIds.slice(0, 100)) query.append("source_id", id);
    const response = await authFetch(
      `${VISUALS_BASE}/summary?${query.toString()}`,
    );
    return response.json();
  },

  /** The redraws asked for in these chapters, newest first. */
  redraws: async (
    sourceIds: string[],
    state?: RedrawState,
  ): Promise<RedrawItem[]> => {
    if (sourceIds.length === 0) return [];
    const query = new URLSearchParams();
    for (const id of sourceIds.slice(0, 100)) query.append("source_id", id);
    if (state) query.set("state", state);
    const response = await authFetch(
      `${VISUALS_BASE}/redraws?${query.toString()}`,
    );
    return response.json();
  },

  /**
   * `image_url` is a relative, signed, public path: render it with a plain
   * `<img>` (no auth header), never through `authFetch`.
   */
  imageSrc: (imageUrl: string | null): string | null =>
    imageUrl ? `${API_BASE_URL}${imageUrl}` : null,
};
