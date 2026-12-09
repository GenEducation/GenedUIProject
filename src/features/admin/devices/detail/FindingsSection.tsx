import { CheckPill, checkTone, sortedTally } from "../canonicalBadges";
import { StatusPill } from "../../components/ui/StatusPill";
import { Card } from "../Card";
import type { DiagnosticFinding, DiagnosticView } from "../types";

/** One finding from the latest report, with what to do about it. */
export function FindingRow({ finding }: { finding: DiagnosticFinding }) {
  const tone = checkTone(finding.status);
  return (
    <div
      className={`rounded-xl border p-3.5 ${
        tone === "danger" ? "border-danger/25 bg-danger-bg/60" : "border-border bg-paper"
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[13.5px] font-bold text-ink">{finding.title ?? finding.id ?? "A check"}</p>
          {finding.subsystem ? (
            <p className="text-[11px] font-bold uppercase tracking-[0.1em] text-muted-light">{finding.subsystem}</p>
          ) : null}
        </div>
        <CheckPill status={finding.status} />
      </div>
      {finding.detail ? <p className="mt-1.5 text-[13px] text-ink/80">{finding.detail}</p> : null}
      {finding.next_step ? (
        <p className="mt-2 text-[12.5px] text-muted">
          <span className="font-bold text-ink/70">Next step: </span>
          {finding.next_step}
        </p>
      ) : null}
    </div>
  );
}

/** What the latest report says is wrong. Nothing to show when it found nothing. */
export function FindingsSection({ diagnostic }: { diagnostic: DiagnosticView }) {
  const findings = Array.isArray(diagnostic.findings) ? diagnostic.findings : [];
  const total = typeof diagnostic.findings_total === "number" ? diagnostic.findings_total : findings.length;
  return (
    <Card
      title="Findings"
      subtitle={
        findings.length === 0
          ? "The latest report found nothing to act on."
          : total > findings.length
            ? `The ${findings.length} most important of ${total}`
            : "What the latest report says needs doing"
      }
      right={
        <span className="flex flex-wrap justify-end gap-1">
          {sortedTally(diagnostic.tally).map(([status, n]) => (
            <StatusPill key={status} tone={checkTone(status)}>
              {n} {status}
            </StatusPill>
          ))}
        </span>
      }
    >
      {findings.length > 0 ? (
        <div className="space-y-2">
          {findings.map((f, i) => (
            <FindingRow key={f.id ?? i} finding={f} />
          ))}
        </div>
      ) : null}
    </Card>
  );
}
