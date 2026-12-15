"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, RefreshCw } from "lucide-react";

import { Button } from "@/components/ui/Button";
import { RelativeTime } from "@/components/shared/RelativeTime";
import { usePolling } from "@/hooks/usePolling";
import { getFleetStats, listFleet } from "../adminService";
import { writesNewBackend } from "../adminApiRouting";
import { PageHeader } from "./ui/PageHeader";
import { ErrorNote } from "./ui/EmptyState";
import { FleetTable, PAGE_SIZE } from "./FleetTable";
import { FleetOverview } from "../devices/fleet/FleetOverview";
import { readPage, readStats } from "../devices/fleetShape";
import { deviceHref } from "../devices/deviceRoute";
import { queryFromSearch, rememberFleetSearch, searchFromQuery } from "../devices/fleetQueryUrl";
import { PreRegisterDeviceModal } from "../devices/PreRegisterDeviceModal";
import { duration } from "../devices/canonicalBadges";
import type { FleetPage, FleetQuery, FleetRow } from "../devices/types";

/** The fleet refreshes on its own this often while the tab is visible. A P4 reports every 10 min. */
const REFRESH_MS = 60_000;

const FIRST_QUERY: FleetQuery = { sort: "attention", page: 1, page_size: PAGE_SIZE };

/** The query the address bar names, so a filtered list survives a visit to a unit. */
function initialQuery(): FleetQuery {
  return typeof window === "undefined" ? FIRST_QUERY : queryFromSearch(window.location.search, PAGE_SIZE);
}

/** Two queries ask for the same page exactly when their URLs match (paging size aside). */
const queryKey = (q: FleetQuery) => `${searchFromQuery(q)}|${q.page_size ?? PAGE_SIZE}`;

/**
 * Admin › Hardware › Devices: every unit the new backend knows, lab and
 * personal alike, with the server's word on whether it is online, healthy and
 * in need of someone.
 */
export function DevicesView() {
  const router = useRouter();
  const [query, setQuery] = useState<FleetQuery>(initialQuery);
  const [registering, setRegistering] = useState(false);
  // Pre-registering has no MVP twin, so it is offered only while the writes go to the new backend.
  const canRegister = writesNewBackend("devices");

  const stats = usePolling(async () => readStats(await getFleetStats()), REFRESH_MS);
  const list = useFleetPage(query);

  const onQuery = useCallback((next: Partial<FleetQuery>) => {
    setQuery((q) => ({ ...q, ...next, page: "page" in next ? next.page : 1 }));
  }, []);

  /** From the overview: one filter at a time, so a click shows exactly what was counted. */
  const applyOnly = useCallback((next: Partial<FleetQuery>) => {
    setQuery((q) => ({ sort: q.sort, page_size: q.page_size, page: 1, ...next }));
  }, []);

  const refresh = () => {
    stats.refresh();
    list.refresh();
  };

  // The address bar follows the list (replaced, not pushed: a filter is not a page to go back to),
  // and the detail page's "All devices" link returns to it.
  useEffect(() => {
    const search = searchFromQuery(query);
    if (window.location.search !== search) {
      window.history.replaceState(null, "", `${window.location.pathname}${search}`);
    }
    rememberFleetSearch(search);
  }, [query]);

  // A refresh can shrink the list under the page being read: go to its last page rather than say it is empty.
  const shown = list.page;
  useEffect(() => {
    if (!shown || list.pending || shown.items.length > 0 || (query.page ?? 1) <= 1) return;
    const last = Math.max(1, Math.ceil(shown.total / (query.page_size ?? PAGE_SIZE)));
    // eslint-disable-next-line react-hooks/set-state-in-effect -- a server answer showed the page is past the end
    if (last < (query.page ?? 1)) setQuery((q) => ({ ...q, page: last }));
  }, [shown, list.pending, query.page, query.page_size]);

  const statsError =
    stats.error || (!stats.isLoading && stats.data === null ? "The server returned fleet counts in an unexpected format." : "");

  const staleAfter = duration(list.page?.diagnostic_stale_after_seconds);
  // The lab rule only matters while the fleet has a lab unit.
  const labGrace = (stats.data?.by_mode.LAB ?? 0) > 0 ? duration(list.page?.lab_heartbeat_grace_seconds) : null;

  return (
    <div>
      <PageHeader
        title="Devices"
        subtitle="Every bot and lab unit, as the server last heard from it."
        actions={
          <>
            {list.updatedAt ? (
              <span className="hidden text-[12.5px] text-muted sm:inline">
                <>Updated{" "}<RelativeTime value={list.updatedAt} className="lowercase" /></>
              </span>
            ) : null}
            <Button
              variant="outline"
              leadingIcon={<RefreshCw size={15} className={list.refreshing ? "animate-spin" : undefined} />}
              onClick={refresh}
            >
              Refresh
            </Button>
            {canRegister ? (
              <Button leadingIcon={<Plus size={15} />} onClick={() => setRegistering(true)}>
                Pre-register unit
              </Button>
            ) : null}
          </>
        }
      />

      {statsError ? (
        <div className="mb-4">
          <ErrorNote>{statsError}</ErrorNote>
        </div>
      ) : null}
      {stats.data ? <FleetOverview stats={stats.data} query={query} onApply={applyOnly} /> : null}

      {list.error ? (
        <div className="mb-4">
          <ErrorNote>{list.error}</ErrorNote>
        </div>
      ) : null}

      <FleetTable
        page={list.page}
        loading={list.loading}
        pending={list.pending}
        query={query}
        stats={stats.data}
        onQuery={onQuery}
        onOpen={(row: FleetRow) => router.push(deviceHref(row.key))}
      />

      {staleAfter || labGrace ? (
        <p className="mt-3 px-1 text-[12px] text-muted">
          {staleAfter ? `A report counts as stale after ${staleAfter}.` : null}
          {staleAfter && labGrace ? " " : null}
          {labGrace ? `A lab unit counts as online for ${labGrace} after its last heartbeat.` : null}
        </p>
      ) : null}

      {registering ? (
        <PreRegisterDeviceModal
          onClose={() => setRegistering(false)}
          onRegistered={(row) => {
            setRegistering(false);
            stats.refresh();
            // Show the new unit: its serial is what the search matches exactly.
            if (row.serial) applyOnly({ q: row.serial });
            else list.refresh();
          }}
        />
      ) : null}
    </div>
  );
}

/**
 * One page of the fleet for `query`, refreshed every minute while visible.
 *
 * Not `usePolling`: that one skips a run while another is in flight, which is
 * right for a fixed fetch and wrong here: change a filter mid-request and the
 * new query would be dropped. Here every query is asked for, and only the
 * newest answer is kept.
 */
function useFleetPage(query: FleetQuery) {
  const [page, setPage] = useState<FleetPage | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);
  /** The query the shown rows (or the shown error) answer; another one means a new page is on its way. */
  const [answered, setAnswered] = useState<string | null>(null);
  const latest = useRef(0);
  const queryRef = useRef(query);
  queryRef.current = query;

  const load = useCallback(async () => {
    const ticket = ++latest.current;
    const asked = queryRef.current;
    setRefreshing(true);
    try {
      const body = readPage(await listFleet(asked));
      if (ticket !== latest.current) return;
      if (body === null) {
        setError("The server returned the device list in an unexpected format.");
        setPage(null);
      } else {
        setError("");
        setPage(body);
        setUpdatedAt(new Date());
      }
    } catch (e) {
      if (ticket !== latest.current) return;
      setError(e instanceof Error ? e.message : "Failed to load devices");
    } finally {
      if (ticket === latest.current) {
        setLoading(false);
        setRefreshing(false);
        setAnswered(queryKey(asked));
      }
    }
  }, []);

  useEffect(() => {
    void load();
  }, [query, load]);

  useEffect(() => {
    const tick = () => {
      if (document.visibilityState === "visible") void load();
    };
    const interval = setInterval(tick, REFRESH_MS);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [load]);

  // Only a changed query counts: the minute's own refresh must not dim rows someone is reading.
  const pending = page !== null && answered !== null && answered !== queryKey(query);
  return { page, error, loading, refreshing, pending, updatedAt, refresh: load };
}
