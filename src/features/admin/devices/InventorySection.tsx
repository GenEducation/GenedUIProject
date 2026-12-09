import type { DiagnosticReport, ReportCheck, ReportSubsystem } from "./types";
import { CheckPill, checkTone, sortedTally } from "./canonicalBadges";
import { StatusPill } from "../components/ui/StatusPill";
import { NestedFields, formatScalar } from "./MetricTree";

/**
 * Every check in the latest report, grouped by the subsystem the device named.
 *
 * Generic on purpose: no check id appears in this file. A check the firmware
 * adds tomorrow shows up here with no change to the console.
 */

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

function CheckCard({ check, metricsIncluded }: { check: ReportCheck; metricsIncluded: boolean }) {
  const tone = checkTone(check.status);
  const frame =
    tone === "danger"
      ? "border-danger/25 bg-danger-bg/60"
      : tone === "pending"
        ? "border-warning-border bg-warning-bg/60"
        : "border-border bg-paper";
  const metrics = isObject(check.metrics) ? check.metrics : null;
  const error = check.error == null || check.error === "" ? null : formatScalar(check.error);

  return (
    <div className={`rounded-xl border p-3.5 ${frame}`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[13.5px] font-bold text-ink">{check.title || check.id}</p>
          {check.title ? <p className="font-mono text-[11px] text-muted-light">{check.id}</p> : null}
        </div>
        <div className="flex items-center gap-1.5">
          {check.permission_limited ? (
            <StatusPill tone="neutral" title="Ran without the privileges to read everything">
              Limited
            </StatusPill>
          ) : null}
          <CheckPill status={check.status} />
        </div>
      </div>
      {check.detail ? <p className="mt-1.5 text-[13px] text-ink/80">{check.detail}</p> : null}
      {error ? <p className="mt-1 font-mono text-[12px] text-danger-ink">{error}</p> : null}
      {check.next_step ? (
        <p className="mt-2 text-[12.5px] text-muted">
          <span className="font-bold text-ink/70">Next step: </span>
          {check.next_step}
        </p>
      ) : null}
      {metricsIncluded && metrics && Object.keys(metrics).length > 0 ? (
        <details className="mt-2.5">
          <summary className="cursor-pointer text-[12px] font-bold text-emerald hover:underline">
            Readings ({Object.keys(metrics).length})
          </summary>
          <div className="mt-2 rounded-lg border border-border bg-white p-3">
            <NestedFields obj={metrics} />
          </div>
        </details>
      ) : null}
    </div>
  );
}

function Tally({ tally }: { tally: Record<string, number> }) {
  return (
    <span className="flex flex-wrap gap-1">
      {sortedTally(tally).map(([status, n]) => (
        <StatusPill key={status} tone={checkTone(status)}>
          {n} {status}
        </StatusPill>
      ))}
    </span>
  );
}

function SubsystemGroup({ group, open }: { group: ReportSubsystem; open: boolean }) {
  const checks = Array.isArray(group.checks) ? group.checks : [];
  return (
    <details open={open} className="group rounded-xl border border-border bg-white">
      <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-3 px-4 py-3 select-none hover:bg-paper">
        <span className="flex items-center gap-2">
          <span className="text-[12px] font-bold uppercase tracking-[0.1em] text-ink">{group.subsystem}</span>
          <span className="text-[12px] text-muted">
            {checks.length} {checks.length === 1 ? "check" : "checks"}
          </span>
        </span>
        <span className="flex items-center gap-2">
          <Tally tally={group.tally} />
          <CheckPill status={group.worst_status} label={`Worst in ${group.subsystem}`} />
        </span>
      </summary>
      <div className="space-y-2 border-t border-border p-3">
        {!group.metrics_included ? (
          <p className="text-[12px] italic text-muted">This report left out the readings for this subsystem.</p>
        ) : null}
        {checks.map((check) => (
          <CheckCard key={check.id} check={check} metricsIncluded={group.metrics_included} />
        ))}
      </div>
    </details>
  );
}

export function InventorySection({ report }: { report: DiagnosticReport }) {
  const subsystems = Array.isArray(report.subsystems) ? report.subsystems : [];
  const other = Array.isArray(report.other) ? report.other : [];
  if (subsystems.length === 0 && other.length === 0) {
    return <p className="text-[13px] text-muted">The latest report carried no checks.</p>;
  }
  return (
    <div className="space-y-2.5">
      {subsystems.map((group) => (
        <SubsystemGroup
          key={group.subsystem}
          group={group}
          open={checkTone(group.worst_status) === "danger"}
        />
      ))}
      {other.length > 0 ? (
        <SubsystemGroup
          group={{
            subsystem: "Other",
            worst_status: "INFO",
            tally: {},
            metrics_included: true,
            checks: other,
          }}
          open={false}
        />
      ) : null}
    </div>
  );
}
