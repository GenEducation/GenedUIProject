"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Search, X } from "lucide-react";

import { Select } from "@/components/ui/Select";
import { RelativeTime } from "@/components/shared/RelativeTime";
import { EmptyState } from "./ui/EmptyState";
import { SegmentedTabs } from "./ui/SegmentedTabs";
import { CARD_SHADOW } from "./ui/fields";
import { useMediaQuery } from "./ui/useMediaQuery";
import {
  AttentionChips,
  CheckPill,
  CONNECTIVITY_LABEL,
  ConnectivityPill,
  duration,
  FRESHNESS_LABEL,
  FreshnessPill,
  HEALTH_LABEL,
  MODE_PLURAL,
  ModePill,
  Note,
  sourceLabel,
  updateResultText,
} from "../devices/canonicalBadges";
import { deviceHref } from "../devices/deviceRoute";
import { largestFirst } from "../devices/fleetShape";
import type { FleetMode, FleetPage, FleetQuery, FleetRow, FleetSort, FleetStats } from "../devices/types";

/**
 * The fleet list. Filtered, sorted and paged on the server: the toolbar only
 * edits the query, and every row is the server's verdict on that unit.
 *
 * Drawn like the console's `DataTable` (same toolbar, rows and phone cards),
 * which pages and filters in the browser and so cannot hold a fleet.
 */

export const PAGE_SIZE = 25;

const SORTS: { value: FleetSort; label: string }[] = [
  { value: "attention", label: "Sort: Problems first" },
  { value: "last_seen", label: "Sort: Last heard" },
  { value: "key", label: "Sort: Key" },
];

/** The filter keys the toolbar can set, for "Clear" and the active count. */
const FILTER_KEYS = [
  "q",
  "mode",
  "connectivity",
  "health",
  "freshness",
  "verdict",
  "firmware",
  "update_result",
  "needs_attention",
  "include_revoked",
] as const;

export const activeFilterCount = (q: FleetQuery) =>
  FILTER_KEYS.filter((k) => q[k] !== undefined && q[k] !== "" && q[k] !== false).length;

const options = (all: string, entries: [string, string][]) => [
  { value: "", label: all },
  ...entries.map(([value, label]) => ({ value, label })),
];

const ACTIVE_FILTER_STYLE = {
  borderColor: "var(--emerald)",
  background: "var(--emerald-50)",
  color: "var(--emerald)",
};

/** The name a person would call the unit by, and what identifies it underneath. */
export function unitName(row: FleetRow): { primary: string; id: string | null } {
  const id = row.reported_device_id ?? row.lab?.hardware_id ?? row.serial ?? null;
  const primary = row.label ?? row.lab?.device_label ?? id ?? row.key;
  return { primary, id: id && id !== primary ? id : null };
}

/** Whose unit it is: the student it is paired to, or the lab it sits in. */
export function unitOwner(row: FleetRow): string {
  if (row.mode === "LAB" && row.lab) return row.lab.lab_name ?? "A lab";
  if (row.student_name) return row.student_name;
  if (row.mode === "PERSONAL") return "A student (name not on file)";
  return "Not paired";
}

function UnitCell({ row }: { row: FleetRow }) {
  const { primary, id } = unitName(row);
  return (
    <div className="min-w-0">
      <span className="flex min-w-0 items-center gap-2">
        <Link
          href={deviceHref(row.key)}
          className="block truncate font-bold text-ink hover:text-emerald hover:underline"
          onClick={(e) => e.stopPropagation()}
        >
          {primary}
        </Link>
        {row.tenancy === "REVOKED" ? (
          <span className="shrink-0 rounded-full bg-canvas px-2 py-0.5 text-[10.5px] font-bold uppercase tracking-[0.08em] text-muted">
            Revoked
          </span>
        ) : null}
      </span>
      <p className="truncate text-[12.5px] font-normal text-muted">{unitOwner(row)}</p>
      {id ? <p className="truncate font-mono text-[11px] font-normal text-muted-light">{id}</p> : null}
    </div>
  );
}

function ConnectivityCell({ row }: { row: FleetRow }) {
  const via = sourceLabel(row.connectivity_source);
  return (
    <div className="space-y-1">
      <ConnectivityPill value={row.connectivity} />
      <p className="text-[12px] text-muted">
        {row.last_seen_at ? <>Heard{" "}<RelativeTime value={row.last_seen_at} className="lowercase" /></> : "Never heard"}
      </p>
      {via && row.connectivity_source !== "NONE" ? <p className="text-[11.5px] text-muted-light">via {via}</p> : null}
    </div>
  );
}

function ReportCell({ row }: { row: FleetRow }) {
  if (row.diagnostic_freshness === "NEVER_REPORTED") return <FreshnessPill value="NEVER_REPORTED" />;
  const age = duration(row.diagnostic_age_seconds);
  return (
    <div className="space-y-1">
      <CheckPill status={row.diagnostic_verdict} label="Latest report" />
      <p className="text-[12px] text-muted">
        {FRESHNESS_LABEL[row.diagnostic_freshness] ?? row.diagnostic_freshness}
        {age ? ` · ${age} old` : ""}
      </p>
    </div>
  );
}

function FirmwareCell({ row }: { row: FleetRow }) {
  const update = updateResultText(row.update_result);
  if (!row.firmware_version && !update && !row.pending_restart) return <span className="text-muted-light">—</span>;
  return (
    <div className="space-y-1">
      {row.firmware_version ? (
        <p className="truncate font-mono text-[12px] text-ink" title={row.firmware_version}>
          {row.firmware_version}
        </p>
      ) : null}
      {row.pending_restart ? (
        <Note tone="info" title="Downloaded; runs after the next restart">
          {row.pending_restart} waits for restart
        </Note>
      ) : update ? (
        <Note tone={update.tone}>{update.text}</Note>
      ) : null}
    </div>
  );
}

const COLUMNS: { key: string; header: string; cell: (r: FleetRow) => React.ReactNode; className?: string }[] = [
  { key: "unit", header: "Unit", cell: (r) => <UnitCell row={r} />, className: "max-w-[260px]" },
  { key: "mode", header: "Mode", cell: (r) => <ModePill value={r.mode} /> },
  { key: "connectivity", header: "Connectivity", cell: (r) => <ConnectivityCell row={r} /> },
  { key: "report", header: "Latest report", cell: (r) => <ReportCell row={r} /> },
  { key: "firmware", header: "Firmware", cell: (r) => <FirmwareCell row={r} />, className: "hidden xl:table-cell" },
  { key: "attention", header: "Attention", cell: (r) => <AttentionChips reasons={r.attention_reasons} /> },
];

/**
 * Open a row as a link would: ⌘/Ctrl-click or a middle click opens the unit in
 * a new tab, a plain click opens it here.
 */
function rowOpenHandlers(row: FleetRow, onOpen: (row: FleetRow) => void) {
  const inNewTab = () => window.open(deviceHref(row.key), "_blank", "noopener");
  return {
    onClick: (e: React.MouseEvent) => {
      if (e.metaKey || e.ctrlKey) inNewTab();
      else onOpen(row);
    },
    onAuxClick: (e: React.MouseEvent) => {
      if (e.button === 1) inNewTab();
    },
  };
}

export function FleetTable({
  page,
  loading,
  pending = false,
  query,
  stats,
  onQuery,
  onOpen,
}: {
  page: FleetPage | null;
  loading: boolean;
  /** A changed query's page is on its way: the rows shown answer the previous one. */
  pending?: boolean;
  query: FleetQuery;
  stats: FleetStats | null;
  /** Change the query. Any change but paging goes back to page 1. */
  onQuery: (next: Partial<FleetQuery>) => void;
  onOpen: (row: FleetRow) => void;
}) {
  const isTable = useMediaQuery("(min-width: 768px)", true);
  const [search, setSearch] = useState(query.q ?? "");
  // The search box follows a query changed from outside it (the overview applies one filter alone, a
  // pre-registered serial, Clear), or its debounce below would put the old words back.
  const [seenQ, setSeenQ] = useState(query.q);
  if (query.q !== seenQ) {
    setSeenQ(query.q);
    if ((query.q ?? "") !== search.trim()) setSearch(query.q ?? "");
  }

  // The server matches a label, a serial or an id, so ask once typing stops.
  useEffect(() => {
    const t = setTimeout(() => {
      if ((query.q ?? "") !== search.trim()) onQuery({ q: search.trim() || undefined });
    }, 350);
    return () => clearTimeout(t);
  }, [search, query.q, onQuery]);

  const active = activeFilterCount(query);
  const rows = page?.items ?? [];
  const total = page?.total ?? 0;
  const current = query.page ?? 1;
  const pageCount = Math.max(1, Math.ceil(total / (query.page_size ?? PAGE_SIZE)));
  const firstShown = total === 0 ? 0 : (current - 1) * (query.page_size ?? PAGE_SIZE) + 1;

  // Fleet-wide counts fit the tabs only while no other filter narrows the list,
  // and only when the server sent them: no stats is "unknown", never "0".
  const counted = stats !== null && (active === 0 || (active === 1 && Boolean(query.mode)));
  const modeTabs = [
    { value: "", label: "All", count: counted ? stats.total : undefined },
    // A mode with no units has no tab: a "Lab units 0" tab would suggest lab units are part of this fleet.
    ...(["PERSONAL", "LAB", "UNASSIGNED"] as FleetMode[])
      .filter((m) => stats === null || (stats.by_mode[m] ?? 0) > 0 || query.mode === m)
      .map((m) => ({
      value: m,
      label: MODE_PLURAL[m],
      count: counted ? (stats.by_mode[m] ?? 0) : undefined,
    })),
  ];

  const firmwareOptions = largestFirst(stats?.by_firmware ?? {}).map(
    ([v]) => [v, v === "NONE" ? "Not reported" : v] as [string, string],
  );
  if (query.firmware && !firmwareOptions.some(([v]) => v === query.firmware)) {
    firmwareOptions.push([query.firmware, query.firmware]);
  }
  const verdictOptions = largestFirst(stats?.by_verdict ?? {}).map(
    ([v]) => [v, v === "NONE" ? "No report" : v] as [string, string],
  );
  if (query.verdict && !verdictOptions.some(([v]) => v === query.verdict)) {
    verdictOptions.push([query.verdict, query.verdict]);
  }

  const clearAll = () => {
    setSearch("");
    onQuery(Object.fromEntries(FILTER_KEYS.map((k) => [k, undefined])) as Partial<FleetQuery>);
  };

  const filterSelect = (
    key: keyof FleetQuery,
    label: string,
    entries: [string, string][],
  ) => (
    <Select
      key={key}
      variant="filter"
      panelWidth={220}
      className="min-w-[150px] shrink-0"
      aria-label={`Filter by ${label.toLowerCase()}`}
      value={(query[key] as string | undefined) ?? ""}
      onChange={(v) => onQuery({ [key]: v || undefined } as Partial<FleetQuery>)}
      options={options(`${label}: All`, entries)}
      buttonStyle={query[key] ? ACTIVE_FILTER_STYLE : undefined}
    />
  );

  const toggle = (on: boolean, label: string, onClick: () => void) => (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={`inline-flex h-9 shrink-0 items-center rounded-full border px-3.5 text-[12.5px] font-bold transition-colors ${
        on ? "border-emerald bg-emerald-50 text-emerald" : "border-border bg-white text-muted hover:text-ink"
      }`}
    >
      {label}
    </button>
  );

  return (
    <section
      className={`relative overflow-hidden rounded-2xl border border-border bg-white ${CARD_SHADOW}`}
      aria-busy={pending || undefined}
    >
      {pending ? (
        <div role="progressbar" aria-label="Loading the filtered list" className="absolute inset-x-0 top-0 z-10 h-0.5 overflow-hidden bg-emerald/10">
          <div className="h-full w-1/3 animate-pulse bg-emerald" />
        </div>
      ) : null}
      {/* Toolbar */}
      <div className="flex flex-col gap-3 border-b border-border p-3 sm:p-4">
        <SegmentedTabs
          label="Filter by mode"
          tabs={modeTabs}
          value={query.mode ?? ""}
          onChange={(v) => onQuery({ mode: (v || undefined) as FleetMode | undefined })}
        />
        <div className="relative min-w-0">
          <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by label, or an exact serial or device id…"
            aria-label="Search devices"
            className="h-10 w-full rounded-[11px] border border-border bg-paper pl-10 pr-9 text-sm text-ink placeholder:text-muted-light transition-colors focus:border-emerald focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald/15"
          />
          {search ? (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => setSearch("")}
              className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-muted hover:bg-ink/5 hover:text-ink"
            >
              <X size={14} />
            </button>
          ) : null}
        </div>
        <div className="-mx-1 flex items-center gap-2 overflow-x-auto px-1 pb-0.5 lg:flex-wrap lg:overflow-visible" style={{ scrollbarWidth: "none" }}>
          {filterSelect("connectivity", "Connectivity", Object.entries(CONNECTIVITY_LABEL))}
          {filterSelect("health", "Health", Object.entries(HEALTH_LABEL))}
          {filterSelect("freshness", "Report", Object.entries(FRESHNESS_LABEL))}
          {filterSelect("verdict", "Verdict", verdictOptions)}
          {filterSelect("firmware", "Firmware", firmwareOptions)}
          {filterSelect("update_result", "Last update", [
            ["ok", "Updated"],
            ["rolled_back", "Rolled back"],
            ["NONE", "None reported"],
          ])}
          {toggle(query.needs_attention === true, "Needs attention", () =>
            onQuery({ needs_attention: query.needs_attention ? undefined : true }),
          )}
          {toggle(Boolean(query.include_revoked), "Show revoked", () =>
            onQuery({ include_revoked: query.include_revoked ? undefined : true }),
          )}
          <Select
            variant="filter"
            panelWidth={220}
            className="shrink-0"
            aria-label="Sort"
            value={query.sort ?? "attention"}
            onChange={(v) => onQuery({ sort: v as FleetSort })}
            options={SORTS}
          />
          {active > 0 ? (
            <button
              type="button"
              onClick={clearAll}
              className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3 text-[13px] font-bold text-emerald hover:bg-emerald-50"
            >
              <X size={14} />
              Clear ({active})
            </button>
          ) : null}
        </div>
      </div>

      {/* Body */}
      {loading && !page ? (
        <div className="p-3 sm:p-4" aria-busy="true">
          <span className="sr-only">Loading…</span>
          <div className="space-y-2.5">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-14 animate-pulse rounded-xl bg-emerald/[0.06]" />
            ))}
          </div>
        </div>
      ) : !page ? (
        // The list did not load. Saying "no devices" here would be a claim about the fleet.
        <EmptyState
          bare
          icon={Search}
          title="The device list did not load."
          body="Nothing is shown rather than an empty fleet. Try Refresh; the error is above."
        />
      ) : rows.length === 0 ? (
        <EmptyState
          bare
          icon={Search}
          title={active ? "No devices match." : "No devices yet."}
          body={
            active
              ? "Nothing in the fleet matches the current search and filters."
              : "A unit appears here once it reports, pairs or is pre-registered."
          }
          action={
            active ? (
              <button type="button" onClick={clearAll} className="text-sm font-bold text-emerald hover:underline">
                Clear search and filters
              </button>
            ) : undefined
          }
        />
      ) : isTable ? (
        <div className={`overflow-x-auto transition-opacity ${pending ? "opacity-60" : ""}`}>
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border">
                {COLUMNS.map((c) => (
                  <th
                    key={c.key}
                    scope="col"
                    className={`whitespace-nowrap px-4 py-3 text-left text-[10.5px] font-bold uppercase tracking-[0.1em] text-muted first:pl-5 ${c.className ?? ""}`}
                  >
                    {c.header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border/70">
              {rows.map((row) => (
                <tr
                  key={row.key}
                  {...rowOpenHandlers(row, onOpen)}
                  className={`cursor-pointer transition-colors hover:bg-paper ${
                    row.tenancy === "REVOKED" ? "bg-canvas/60" : ""
                  }`}
                >
                  {COLUMNS.map((c) => (
                    <td key={c.key} className={`px-4 py-3 align-top text-ink/75 first:pl-5 ${c.className ?? ""}`}>
                      {c.cell(row)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <ul className={`divide-y divide-border/70 transition-opacity ${pending ? "opacity-60" : ""}`}>
          {rows.map((row) => (
            <li
              key={row.key}
              className={`px-4 py-4 ${row.tenancy === "REVOKED" ? "bg-canvas/60" : ""}`}
              {...rowOpenHandlers(row, onOpen)}
            >
              <UnitCell row={row} />
              <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2.5">
                {COLUMNS.slice(1).map((c) => (
                  <div key={c.key} className="min-w-0">
                    <dt className="text-[10px] font-bold uppercase tracking-[0.1em] text-muted">{c.header}</dt>
                    <dd className="mt-0.5 break-words text-[13px] text-ink/80">{c.cell(row)}</dd>
                  </div>
                ))}
              </dl>
            </li>
          ))}
        </ul>
      )}

      {/* Footer: paging */}
      {page && total > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-4 py-3 text-[13px] text-muted sm:px-5">
          <span className="tabular-nums">
            {firstShown}–{Math.min(total, firstShown + rows.length - 1)} of {total}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-label="Previous page"
              disabled={current <= 1}
              onClick={() => onQuery({ page: current - 1 })}
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-border text-ink hover:bg-paper disabled:opacity-40"
            >
              <ChevronLeft size={16} />
            </button>
            <span className="min-w-[4.5rem] text-center tabular-nums">
              {current} / {pageCount}
            </span>
            <button
              type="button"
              aria-label="Next page"
              disabled={current >= pageCount}
              onClick={() => onQuery({ page: current + 1 })}
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-border text-ink hover:bg-paper disabled:opacity-40"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      ) : null}
    </section>
  );
}
