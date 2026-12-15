"use client";

import type { ComponentType, ReactNode } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { AlertTriangle, Cpu, MonitorSmartphone, Wifi, Wrench } from "lucide-react";

import { CARD_SHADOW } from "../../components/ui/fields";
import { LS_COLORS } from "../../analytics/colors";
import { largestFirst } from "../fleetShape";
import { attentionLabel, CONNECTIVITY_LABEL, MODE_PLURAL } from "../canonicalBadges";
import type { FleetQuery, FleetStats } from "../types";

/**
 * The top of the Devices screen: the fleet in four numbers, then how it splits.
 *
 * Every number is a server count from `/admin/devices/stats`; nothing is
 * counted in the browser. A number or a segment that names a filter applies it
 * to the list below, so "3 offline" is one click from the three units.
 */

type Icon = ComponentType<{ size?: number; className?: string }>;

const CARD = `rounded-2xl border border-border bg-white ${CARD_SHADOW}`;
const fmt = (n: number) => n.toLocaleString();

function Rise({ i, className, children }: { i: number; className?: string; children: ReactNode }) {
  // The system's "reduce motion" setting: the cards are simply there.
  const still = useReducedMotion();
  return (
    <motion.div
      initial={still ? false : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: "easeOut", delay: i * 0.05 }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

function Kpi({
  label,
  value,
  hint,
  icon: Icon,
  well,
  onSelect,
  selected,
}: {
  label: string;
  value: number;
  hint?: ReactNode;
  icon: Icon;
  well: string;
  onSelect?: () => void;
  selected?: boolean;
}) {
  const body = (
    <>
      <span className={`flex h-9 w-9 items-center justify-center rounded-xl sm:h-10 sm:w-10 ${well}`}>
        <Icon size={18} />
      </span>
      <p className="mt-3 text-[10.5px] font-bold uppercase tracking-[0.1em] text-muted sm:mt-4 sm:text-[11px]">
        {label}
      </p>
      <p className="mt-0.5 font-serif text-[26px] font-bold leading-none tabular-nums text-ink sm:text-[32px]">
        {fmt(value)}
      </p>
      {hint ? <p className="mt-2 text-[12px] leading-snug text-muted sm:text-[12.5px]">{hint}</p> : null}
    </>
  );
  const cls = `${CARD} flex h-full w-full flex-col items-start justify-start p-4 text-left transition-all duration-200 sm:p-5`;
  if (!onSelect) return <div className={cls}>{body}</div>;
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      className={`${cls} hover:-translate-y-0.5 hover:shadow-[0_6px_20px_rgba(29,99,21,.08)] ${
        selected ? "ring-2 ring-emerald/30" : ""
      }`}
    >
      {body}
    </button>
  );
}

interface Segment {
  key: string;
  label: string;
  value: number;
  color: string;
  apply?: Partial<FleetQuery>;
}

/** One stacked bar with its legend; a legend entry that names a filter applies it. */
function MixBar({
  title,
  segments,
  onApply,
}: {
  title: string;
  segments: Segment[];
  onApply: (q: Partial<FleetQuery>) => void;
}) {
  const shown = segments.filter((s) => s.value > 0);
  const total = shown.reduce((sum, s) => sum + s.value, 0);
  return (
    <div>
      <p className="mb-2 text-[10.5px] font-bold uppercase tracking-[0.1em] text-muted">{title}</p>
      <div
        className="flex h-3 w-full overflow-hidden rounded-full bg-soft-surface"
        role="img"
        aria-label={`${title}: ${shown.map((s) => `${s.label} ${s.value}`).join(", ") || "none"}`}
      >
        {total > 0
          ? shown.map((s) => (
              <span
                key={s.key}
                className="h-full border-r-2 border-white last:border-r-0"
                style={{ width: `${(s.value / total) * 100}%`, background: s.color }}
              />
            ))
          : null}
      </div>
      <ul className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1.5">
        {shown.map((s) => {
          const inner = (
            <>
              <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: s.color }} />
              {s.label}{" "}
              <span className="font-bold tabular-nums text-ink">{fmt(s.value)}</span>
            </>
          );
          return (
            <li key={s.key}>
              {s.apply ? (
                <button
                  type="button"
                  onClick={() => onApply(s.apply!)}
                  className="inline-flex items-center gap-1.5 rounded-md text-[12.5px] text-muted transition-colors hover:text-emerald"
                >
                  {inner}
                </button>
              ) : (
                <span className="inline-flex items-center gap-1.5 text-[12.5px] text-muted">{inner}</span>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

const VERDICT_COLOR: Record<string, string> = {
  PASS: LS_COLORS.emerald,
  WARN: LS_COLORS.amber,
  UNKNOWN: LS_COLORS.amber,
  FAIL: LS_COLORS.danger,
  NONE: LS_COLORS.axis,
};

export function FleetOverview({
  stats,
  query,
  onApply,
}: {
  stats: FleetStats;
  query: FleetQuery;
  onApply: (q: Partial<FleetQuery>) => void;
}) {
  const conn = stats.by_connectivity;
  const mode = stats.by_mode;
  const topReason = largestFirst(stats.by_attention_reason)[0];
  const firmware = largestFirst(stats.by_firmware);
  const firmwareMax = firmware[0]?.[1] ?? 0;

  return (
    <div className="mb-6 space-y-4 sm:mb-8 sm:space-y-5">
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <Rise i={0}>
          <Kpi
            label="Units"
            value={stats.total}
            icon={MonitorSmartphone}
            well="bg-ink/5 text-ink"
            hint={
              (["PERSONAL", "LAB", "UNASSIGNED"] as const)
                .filter((m) => mode[m])
                .map((m) => `${fmt(mode[m])} ${MODE_PLURAL[m].toLowerCase()}`)
                .join(" · ") || "None registered yet"
            }
          />
        </Rise>
        <Rise i={1}>
          <Kpi
            label="Online"
            value={conn.ONLINE ?? 0}
            icon={Wifi}
            well="bg-emerald-50 text-emerald"
            onSelect={() => onApply({ connectivity: "ONLINE" })}
            selected={query.connectivity === "ONLINE"}
            hint={`${fmt(conn.OFFLINE ?? 0)} offline · ${fmt(conn.UNKNOWN ?? 0)} unknown`}
          />
        </Rise>
        <Rise i={2}>
          <Kpi
            label="Needs attention"
            value={stats.needs_attention}
            icon={AlertTriangle}
            well="bg-warning-bg text-warning-ink"
            onSelect={() => onApply({ needs_attention: true })}
            selected={query.needs_attention === true}
            hint={topReason ? `Most often: ${attentionLabel(topReason[0]).toLowerCase()}` : "Nothing waiting on you"}
          />
        </Rise>
        <Rise i={3}>
          <Kpi
            label="Needs service"
            value={stats.by_health.NEEDS_SERVICE ?? 0}
            icon={Wrench}
            well="bg-danger-bg text-danger-ink"
            onSelect={() => onApply({ health: "NEEDS_SERVICE" })}
            selected={query.health === "NEEDS_SERVICE"}
            hint={stats.revoked ? `${fmt(stats.revoked)} revoked, not counted` : "A self-test or report asks for it"}
          />
        </Rise>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:gap-5 lg:grid-cols-3">
        <Rise i={4} className="lg:col-span-2">
          <section className={`${CARD} h-full p-5 sm:p-6`}>
            <h2 className="font-serif text-lg font-bold text-ink">The fleet at a glance</h2>
            <p className="mb-5 text-[13px] text-muted">How the server last heard each unit, and what its report said</p>
            <div className="space-y-5">
              <MixBar
                title="Connectivity"
                onApply={onApply}
                segments={(["ONLINE", "OFFLINE", "UNKNOWN"] as const).map((c) => ({
                  key: c,
                  label: CONNECTIVITY_LABEL[c],
                  value: conn[c] ?? 0,
                  color: c === "ONLINE" ? LS_COLORS.emerald : c === "OFFLINE" ? LS_COLORS.danger : LS_COLORS.amber,
                  apply: { connectivity: c },
                }))}
              />
              <MixBar
                title="Latest report"
                onApply={onApply}
                segments={largestFirst(stats.by_verdict).map(([v, n]) => ({
                  key: v,
                  label: v === "NONE" ? "No report" : v,
                  value: n,
                  color: VERDICT_COLOR[v] ?? LS_COLORS.blue,
                  apply: { verdict: v },
                }))}
              />
              <MixBar
                title="Mode"
                onApply={onApply}
                segments={(["PERSONAL", "LAB", "UNASSIGNED"] as const).map((m) => ({
                  key: m,
                  label: MODE_PLURAL[m],
                  value: mode[m] ?? 0,
                  color: m === "PERSONAL" ? LS_COLORS.blue : m === "LAB" ? LS_COLORS.teal : LS_COLORS.axis,
                  apply: { mode: m },
                }))}
              />
            </div>
          </section>
        </Rise>

        <Rise i={5}>
          <section className={`${CARD} h-full p-5 sm:p-6`}>
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-serif text-lg font-bold text-ink">Firmware</h2>
                <p className="mb-4 text-[13px] text-muted">What each unit says it runs</p>
              </div>
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-ink/5 text-ink">
                <Cpu size={17} />
              </span>
            </div>
            {firmware.length === 0 ? (
              <p className="text-[13px] text-muted-light">No unit has said yet.</p>
            ) : (
              <ul className="space-y-2.5">
                {firmware.slice(0, 6).map(([version, n]) => (
                  <li key={version}>
                    <button
                      type="button"
                      onClick={() => onApply({ firmware: version })}
                      aria-pressed={query.firmware === version}
                      className="group block w-full text-left"
                    >
                      <span className="flex items-baseline justify-between gap-3 text-[12.5px]">
                        <span
                          className={`min-w-0 truncate ${
                            version === "NONE" ? "text-muted" : "font-mono text-ink"
                          } group-hover:text-emerald`}
                          title={version}
                        >
                          {version === "NONE" ? "Not reported" : version}
                        </span>
                        <span className="shrink-0 font-bold tabular-nums text-ink">{fmt(n)}</span>
                      </span>
                      <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-soft-surface">
                        <span
                          className="block h-full rounded-full"
                          style={{
                            width: `${firmwareMax ? (n / firmwareMax) * 100 : 0}%`,
                            background: version === "NONE" ? LS_COLORS.axis : LS_COLORS.emerald,
                          }}
                        />
                      </span>
                    </button>
                  </li>
                ))}
                {firmware.length > 6 ? (
                  <li className="text-[12px] text-muted">+{firmware.length - 6} more versions in the filter</li>
                ) : null}
              </ul>
            )}
          </section>
        </Rise>
      </div>
    </div>
  );
}
