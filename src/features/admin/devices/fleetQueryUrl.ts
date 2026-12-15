import type { Connectivity, FleetMode, FleetQuery, FleetSort, Freshness, Health, UpdateResultFilter } from "./types";

/**
 * The fleet list's query in the address bar, so a filtered list survives a
 * visit to a unit (back, or "All devices") and can be shared as a link.
 *
 * Only values the toolbar can set are read back; anything else in the URL is
 * ignored rather than sent to the server. The defaults (problems first, page 1,
 * 25 a page) are left out, so an unfiltered list is a bare `/admin/devices`.
 */

const MODES: readonly FleetMode[] = ["LAB", "PERSONAL", "UNASSIGNED"];
const CONNECTIVITY: readonly Connectivity[] = ["ONLINE", "OFFLINE", "UNKNOWN"];
const HEALTH: readonly Health[] = ["OK", "NEEDS_SERVICE", "UNKNOWN"];
const FRESHNESS: readonly Freshness[] = ["FRESH", "STALE", "NEVER_REPORTED"];
const UPDATE: readonly UpdateResultFilter[] = ["ok", "rolled_back", "NONE"];
const SORTS: readonly FleetSort[] = ["attention", "last_seen", "key"];

export const DEFAULT_SORT: FleetSort = "attention";

const oneOf = <T extends string>(allowed: readonly T[], v: string | null): T | undefined =>
  v !== null && (allowed as readonly string[]).includes(v) ? (v as T) : undefined;

const text = (v: string | null, max = 200): string | undefined => {
  const t = v?.trim();
  return t ? t.slice(0, max) : undefined;
};

/** The query a fleet URL's search string names, on top of the list's defaults. */
export function queryFromSearch(search: string, pageSize: number): FleetQuery {
  const p = new URLSearchParams(search);
  const page = Number(p.get("page"));
  const query: FleetQuery = {
    q: text(p.get("q")),
    mode: oneOf(MODES, p.get("mode")),
    connectivity: oneOf(CONNECTIVITY, p.get("connectivity")),
    health: oneOf(HEALTH, p.get("health")),
    freshness: oneOf(FRESHNESS, p.get("freshness")),
    verdict: text(p.get("verdict"), 40),
    firmware: text(p.get("firmware"), 80),
    update_result: oneOf(UPDATE, p.get("update_result")),
    needs_attention: p.get("needs_attention") === "true" ? true : undefined,
    include_revoked: p.get("include_revoked") === "true" ? true : undefined,
    sort: oneOf(SORTS, p.get("sort")) ?? DEFAULT_SORT,
    page: Number.isInteger(page) && page > 1 ? page : 1,
    page_size: pageSize,
  };
  // Drop the unset keys, so the query compares and logs like one built by hand.
  return Object.fromEntries(Object.entries(query).filter(([, v]) => v !== undefined)) as FleetQuery;
}

/** The search string (with its `?`, or empty) for a query; the defaults are left out. */
export function searchFromQuery(query: FleetQuery): string {
  const p = new URLSearchParams();
  const put = (name: string, v: string | undefined) => {
    if (v) p.set(name, v);
  };
  put("q", query.q?.trim());
  put("mode", query.mode);
  put("connectivity", query.connectivity);
  put("health", query.health);
  put("freshness", query.freshness);
  put("verdict", query.verdict);
  put("firmware", query.firmware);
  put("update_result", query.update_result);
  if (query.needs_attention) p.set("needs_attention", "true");
  if (query.include_revoked) p.set("include_revoked", "true");
  if (query.sort && query.sort !== DEFAULT_SORT) p.set("sort", query.sort);
  if (query.page && query.page > 1) p.set("page", String(query.page));
  const s = p.toString();
  return s ? `?${s}` : "";
}

const LAST_LIST_KEY = "gened_admin_fleet_search";

/** Remember the list's search string for the detail page's "All devices" link. */
export function rememberFleetSearch(search: string): void {
  try {
    sessionStorage.setItem(LAST_LIST_KEY, search);
  } catch {
    // Storage off (private mode, quota): the link falls back to the bare list.
  }
}

/** The fleet list as it was last left in this tab, or the bare list. */
export function lastFleetHref(): string {
  let search = "";
  try {
    search = sessionStorage.getItem(LAST_LIST_KEY) ?? "";
  } catch {
    search = "";
  }
  return `/admin/devices${search.startsWith("?") ? search : ""}`;
}
