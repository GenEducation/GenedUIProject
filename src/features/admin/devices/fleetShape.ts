import type { FleetPage, FleetRow, FleetStats } from "./types";

/**
 * Guards for the fleet's two list responses.
 *
 * A 200 can carry the wrong body: a proxy's HTML, an older backend, a field
 * renamed. On 4 Oct a stats body without `by_connectivity` threw during render
 * and unmounted the whole admin route (fixed in `1914ade`). So nothing reads a
 * response field before it is checked here; what cannot be read becomes empty,
 * and the screen says the server answered in an unexpected format.
 */

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

const count = (v: unknown): number => (typeof v === "number" && Number.isFinite(v) ? v : 0);

function counts(v: unknown): Record<string, number> {
  if (!isObject(v)) return {};
  const out: Record<string, number> = {};
  for (const [k, n] of Object.entries(v)) {
    if (typeof n === "number" && Number.isFinite(n)) out[k] = n;
  }
  return out;
}

/** The stats rollup, every field guarded. `null` when the body is not an object at all. */
export function readStats(body: unknown): FleetStats | null {
  if (!isObject(body)) return null;
  return {
    total: count(body.total),
    needs_attention: count(body.needs_attention),
    revoked: count(body.revoked),
    by_record: counts(body.by_record),
    by_mode: counts(body.by_mode),
    by_connectivity: counts(body.by_connectivity),
    by_health: counts(body.by_health),
    by_freshness: counts(body.by_freshness),
    by_verdict: counts(body.by_verdict),
    by_attention_reason: counts(body.by_attention_reason),
    by_firmware: counts(body.by_firmware),
  };
}

/** A row is usable if it has a key; its other fields are rendered defensively. */
const isRow = (v: unknown): v is FleetRow => isObject(v) && typeof v.key === "string" && v.key !== "";

/** One page of the fleet. `null` when there is no list in it. Rows without a key are dropped. */
export function readPage(body: unknown): FleetPage | null {
  if (!isObject(body) || !Array.isArray(body.items)) return null;
  const items = body.items.filter(isRow).map((row) => ({
    ...row,
    attention_reasons: Array.isArray(row.attention_reasons) ? row.attention_reasons : [],
    needs_service: Array.isArray(row.needs_service) ? row.needs_service : [],
  }));
  return {
    items,
    total: typeof body.total === "number" ? body.total : items.length,
    page: typeof body.page === "number" ? body.page : 1,
    page_size: typeof body.page_size === "number" ? body.page_size : items.length,
    sort: typeof body.sort === "string" ? body.sort : "attention",
    diagnostic_stale_after_seconds: count(body.diagnostic_stale_after_seconds),
    lab_heartbeat_grace_seconds: count(body.lab_heartbeat_grace_seconds),
  };
}

/** Values of a count map, largest first: the order a breakdown reads in. */
export function largestFirst(map: Record<string, number>): [string, number][] {
  return Object.entries(map)
    .filter(([, n]) => n > 0)
    .sort(([a, x], [b, y]) => y - x || a.localeCompare(b, undefined, { numeric: true }));
}
