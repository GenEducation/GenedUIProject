"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw } from "lucide-react";

import { Button } from "@/components/ui/Button";
import { RelativeTime } from "@/components/shared/RelativeTime";
import { usePolling } from "@/hooks/usePolling";
import { getFleetStats, listFleet } from "../adminService";
import { PageHeader } from "./ui/PageHeader";
import { ErrorNote } from "./ui/EmptyState";
import { FleetTable, PAGE_SIZE } from "./FleetTable";
import { FleetOverview } from "../devices/fleet/FleetOverview";
import { readPage, readStats } from "../devices/fleetShape";
import { deviceHref } from "../devices/deviceRoute";
import { duration } from "../devices/canonicalBadges";
import type { FleetPage, FleetQuery, FleetRow } from "../devices/types";

/** The fleet refreshes on its own this often while the tab is visible. A P4 reports every 10 min. */
const REFRESH_MS = 60_000;

const FIRST_QUERY: FleetQuery = { sort: "attention", page: 1, page_size: PAGE_SIZE };

/**
 * Admin › Hardware › Devices: every unit the new backend knows, lab and
 * personal alike, with the server's word on whether it is online, healthy and
 * in need of someone.
 */
export function DevicesView() {
  const router = useRouter();
  const [query, setQuery] = useState<FleetQuery>(FIRST_QUERY);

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
  const latest = useRef(0);
  const queryRef = useRef(query);
  queryRef.current = query;

  const load = useCallback(async () => {
    const ticket = ++latest.current;
    setRefreshing(true);
    try {
      const body = readPage(await listFleet(queryRef.current));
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

  return { page, error, loading, refreshing, updatedAt, refresh: load };
}
