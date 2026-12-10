"use client";

/**
 * How the fleet's server-side states are named and coloured.
 *
 * The rule, in one line: NOTHING HERE DECIDES ANYTHING. Online, stale, needs
 * attention and every threshold behind them arrive from the server; these
 * helpers only name and colour what it sent. The Lab screens once shipped a
 * hardcoded 10-minute constant against a 15-minute backend one and the two
 * disagreed on screen. New code reads the server's number.
 *
 * Colours go through the console's `StatusPill` tones, so a state wears the
 * same colour here as anywhere else in the admin. `UNKNOWN` is amber and never
 * green: it means nobody could look, not that all is well.
 */

import type { ReactNode } from "react";
import { StatusPill, type PillTone } from "../components/ui/StatusPill";
import type {
  CheckStatus,
  Connectivity,
  FleetMode,
  FleetRecord,
  Freshness,
  Health,
  Tenancy,
} from "./types";

function toneOf<T extends string>(map: Record<T, PillTone>, value: string | null | undefined): PillTone {
  return (value != null && (map as Record<string, PillTone>)[value]) || "neutral";
}

// ── Connectivity ───────────────────────────────────────────────

const CONNECTIVITY_TONE: Record<Connectivity, PillTone> = {
  ONLINE: "success",
  OFFLINE: "danger",
  UNKNOWN: "pending",
};

export const CONNECTIVITY_LABEL: Record<Connectivity, string> = {
  ONLINE: "Online",
  OFFLINE: "Offline",
  UNKNOWN: "Unknown",
};

export function ConnectivityPill({ value }: { value: Connectivity }) {
  return (
    <StatusPill tone={toneOf(CONNECTIVITY_TONE, value)} dot title={`Connectivity: ${value}`}>
      {CONNECTIVITY_LABEL[value] ?? value}
    </StatusPill>
  );
}

/** Where the server heard the unit from. */
export const CONNECTIVITY_SOURCE_LABEL: Record<string, string> = {
  HEALTH_REPORT: "its own reports",
  LAB_HEARTBEAT: "lab heartbeat",
  MQTT: "device status (MQTT)",
  NONE: "no channel",
};

export const sourceLabel = (source: string | null | undefined) =>
  source ? (CONNECTIVITY_SOURCE_LABEL[source] ?? source.toLowerCase().replaceAll("_", " ")) : null;

/** Why connectivity is unknown, in words an operator can act on. */
export const CONNECTIVITY_REASON: Record<string, string> = {
  never_reported: "Has not sent a report yet.",
  never_connected: "Enrolled in a lab, but has never connected.",
  no_transport: "Holds no live connection the server can see, so it cannot say either way.",
  shared_topic:
    "Two or more units share this student's status topic, so the online flag cannot name one of them.",
};

// ── Health and the latest report ───────────────────────────────

const HEALTH_TONE: Record<Health, PillTone> = { OK: "success", NEEDS_SERVICE: "danger", UNKNOWN: "pending" };
export const HEALTH_LABEL: Record<Health, string> = { OK: "OK", NEEDS_SERVICE: "Needs service", UNKNOWN: "Unknown" };

export function HealthPill({ value }: { value: Health }) {
  return <StatusPill tone={toneOf(HEALTH_TONE, value)}>{HEALTH_LABEL[value] ?? value}</StatusPill>;
}

const CHECK_TONE: Record<string, PillTone> = {
  PASS: "success",
  WARN: "pending",
  FAIL: "danger",
  UNKNOWN: "pending",
  STALE: "pending",
  EXPECTED: "info",
  SKIP: "neutral",
  INFO: "neutral",
};

export const checkTone = (status: CheckStatus | null | undefined): PillTone => toneOf(CHECK_TONE, status);

/** A check's or a report's status, exactly as the device wrote it. */
export function CheckPill({ status, label }: { status: CheckStatus | null | undefined; label?: string }) {
  const shown = status || "UNKNOWN";
  return (
    <StatusPill tone={checkTone(shown)} title={label}>
      {shown}
    </StatusPill>
  );
}

/** Worst first, so the counts that matter are not buried under PASS. */
export const TALLY_ORDER = ["FAIL", "WARN", "UNKNOWN", "STALE", "PASS", "EXPECTED", "SKIP", "INFO"];

export function sortedTally(tally: Record<string, number> | null | undefined): [string, number][] {
  const entries = Object.entries(tally ?? {}).filter(([, n]) => typeof n === "number" && n > 0);
  const rank = (s: string) => (TALLY_ORDER.includes(s) ? TALLY_ORDER.indexOf(s) : TALLY_ORDER.length);
  return entries.sort(([a], [b]) => rank(a) - rank(b) || a.localeCompare(b));
}

const FRESHNESS_TONE: Record<Freshness, PillTone> = {
  FRESH: "success",
  STALE: "pending",
  NEVER_REPORTED: "neutral",
};

export const FRESHNESS_LABEL: Record<Freshness, string> = {
  FRESH: "Fresh",
  STALE: "Stale",
  NEVER_REPORTED: "Never reported",
};

export function FreshnessPill({ value }: { value: Freshness }) {
  return <StatusPill tone={toneOf(FRESHNESS_TONE, value)}>{FRESHNESS_LABEL[value] ?? value}</StatusPill>;
}

// ── Mode, tenancy, record ──────────────────────────────────────

export const MODE_LABEL: Record<FleetMode, string> = {
  PERSONAL: "Personal bot",
  LAB: "Lab",
  UNASSIGNED: "Unassigned",
};

/** Tab labels, plural. */
export const MODE_PLURAL: Record<FleetMode, string> = {
  PERSONAL: "Personal bots",
  LAB: "Lab units",
  UNASSIGNED: "Unassigned",
};

export function ModePill({ value }: { value: FleetMode }) {
  return (
    <StatusPill tone={value === "LAB" ? "info" : "neutral"}>{MODE_LABEL[value] ?? value}</StatusPill>
  );
}

const TENANCY_TONE: Record<Tenancy, PillTone> = {
  ACTIVE: "success",
  HISTORICAL: "neutral",
  REVOKED: "danger",
  NONE: "neutral",
};

export function TenancyPill({ value }: { value: Tenancy }) {
  return <StatusPill tone={toneOf(TENANCY_TONE, value)}>{value === "NONE" ? "No lab" : value}</StatusPill>;
}

export const TENANCY_REASON: Record<string, string> = {
  expired: "The lab enrollment has expired.",
  revoked: "The lab enrollment was revoked.",
};

/**
 * What kind of record a unit came from, in the operator's terms. `LEGACY_*` is
 * an action, not a fault: the unit has not yet sent a report that carries its
 * chip serial, so the server holds no canonical record for it yet.
 */
export const RECORD_LABEL: Record<FleetRecord, string> = {
  CANONICAL: "Registered",
  LEGACY_LAB: "Lab only, no serial yet",
  LEGACY_PERSONAL: "MQTT only, no serial yet",
};

// ── Attention ──────────────────────────────────────────────────

/**
 * Each reason says what is wrong; the next step differs between them, which is
 * why the server sends reasons rather than one boolean.
 */
export const ATTENTION_LABEL: Record<string, string> = {
  needs_service: "Its self-test asks for service",
  offline_lab: "A lab unit is offline",
  diagnostic_fail: "A check failed",
  diagnostic_unknown: "Some checks could not run",
  diagnostic_stale: "Its report has gone stale",
  unit_key_clash: "Two boards claimed this unit",
};

export const attentionLabel = (reason: string) => ATTENTION_LABEL[reason] ?? reason.replaceAll("_", " ");

export function AttentionChips({ reasons }: { reasons: string[] | null | undefined }) {
  const list = Array.isArray(reasons) ? reasons : [];
  if (list.length === 0) return <span className="text-muted-light">—</span>;
  return (
    <span className="flex flex-wrap gap-1">
      {list.map((r) => (
        <Note key={r} tone="pending">
          {attentionLabel(r)}
        </Note>
      ))}
    </span>
  );
}

// ── Numbers the server sent ────────────────────────────────────

/** "10 min", "1 h", "90 s": a duration the server sent, never one made up here. */
export function duration(seconds: number | null | undefined): string | null {
  if (seconds == null || !Number.isFinite(seconds) || seconds < 0) return null;
  if (seconds < 90) return `${Math.round(seconds)} s`;
  const minutes = Math.round(seconds / 60);
  if (minutes < 90) return `${minutes} min`;
  const hours = Math.round((minutes / 60) * 10) / 10;
  if (hours < 48) return `${hours} h`;
  return `${Math.round(hours / 24)} d`;
}

/** "Reports every 10 min · online if heard within 25 min", or null when the server sent neither. */
export function cadence(row: {
  report_interval_seconds: number | null;
  online_within_seconds: number | null;
}): string | null {
  const every = duration(row.report_interval_seconds);
  const within = duration(row.online_within_seconds);
  if (!every && !within) return null;
  return [every && `Reports every ${every}`, within && `online if heard within ${within}`]
    .filter(Boolean)
    .join(" · ");
}

/** `ok:0.6.1` → "Updated to 0.6.1"; `rolled_back:0.6.1` → "0.6.1 rolled back". */
export function updateResultText(value: string | null | undefined): { text: string; tone: PillTone } | null {
  if (!value) return null;
  const cut = value.indexOf(":");
  const kind = cut === -1 ? value : value.slice(0, cut);
  const version = cut === -1 ? "" : value.slice(cut + 1);
  if (kind === "ok") return { text: `Updated to ${version}`, tone: "success" };
  if (kind === "rolled_back") return { text: `${version} rolled back`, tone: "danger" };
  return { text: value, tone: "neutral" };
}

const NOTE_TONE: Record<PillTone, string> = {
  success: "bg-emerald-50 text-emerald-700",
  brand: "bg-accent text-accent-ink",
  pending: "bg-warning-bg text-warning-ink",
  danger: "bg-danger-bg text-danger-ink",
  info: "bg-info/10 text-info",
  neutral: "bg-canvas text-muted",
};

/**
 * A short sentence in a pill's colours, for text that must keep its case: a
 * version string is `0.6.1+a1b2c3d`, never `0.6.1+A1B2C3D`.
 */
export function Note({ tone = "neutral", title, children }: { tone?: PillTone; title?: string; children: ReactNode }) {
  return (
    <span
      title={title}
      className={`inline-flex max-w-full items-center rounded-md px-1.5 py-0.5 text-[11.5px] font-semibold ${NOTE_TONE[tone]}`}
    >
      <span className="truncate">{children}</span>
    </span>
  );
}

/** A label/value line, for cards that list facts. */
export function Fact({ label, children, mono }: { label: string; children: ReactNode; mono?: boolean }) {
  return (
    <div className="min-w-0">
      <dt className="text-[10.5px] font-bold uppercase tracking-[0.1em] text-muted">{label}</dt>
      <dd className={`mt-1 break-words text-[13.5px] text-ink ${mono ? "font-mono text-[12.5px]" : ""}`}>
        {children ?? <span className="text-muted-light">—</span>}
      </dd>
    </div>
  );
}
