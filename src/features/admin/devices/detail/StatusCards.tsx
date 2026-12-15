import type { ComponentType, ReactNode } from "react";
import { AlertTriangle, Cpu, FileCheck2, Wifi } from "lucide-react";

import { RelativeTime } from "@/components/shared/RelativeTime";
import { CARD_SHADOW } from "../../components/ui/fields";
import {
  attentionLabel,
  cadence,
  CheckPill,
  CONNECTIVITY_REASON,
  ConnectivityPill,
  duration,
  FreshnessPill,
  HealthPill,
  Note,
  sourceLabel,
  updateResultText,
} from "../canonicalBadges";
import type { DeviceDetail } from "../types";

/**
 * The four questions an admin opens a unit to answer: is it there, is it well,
 * what does it run, and does it need someone. Each answer is the server's.
 */

type Icon = ComponentType<{ size?: number; className?: string }>;

function StatusCard({ title, icon: Icon, children }: { title: string; icon: Icon; children: ReactNode }) {
  return (
    <section className={`rounded-2xl border border-border bg-white p-4 sm:p-5 ${CARD_SHADOW}`}>
      <div className="mb-3 flex items-center gap-2.5">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-ink/5 text-ink">
          <Icon size={16} />
        </span>
        <h2 className="text-[10.5px] font-bold uppercase tracking-[0.1em] text-muted">{title}</h2>
      </div>
      <div className="flex flex-col items-start gap-2 text-[13px] text-ink/80">{children}</div>
    </section>
  );
}

const Muted = ({ children }: { children: ReactNode }) => <p className="text-[12.5px] text-muted">{children}</p>;

export function StatusCards({ device }: { device: DeviceDetail }) {
  const via = sourceLabel(device.connectivity_source);
  const reason = device.connectivity_reason
    ? (CONNECTIVITY_REASON[device.connectivity_reason] ?? device.connectivity_reason)
    : null;
  const every = cadence(device);
  const update = updateResultText(device.update_result);
  const reportAge = duration(device.diagnostic_age_seconds);
  const reasons = Array.isArray(device.attention_reasons) ? device.attention_reasons : [];
  const service = Array.isArray(device.needs_service) ? device.needs_service : [];

  return (
    <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-4">
      <StatusCard title="Connectivity" icon={Wifi}>
        <ConnectivityPill value={device.connectivity} />
        <p>
          {device.last_seen_at ? <>Last heard{" "}<RelativeTime value={device.last_seen_at} className="lowercase" /></> : "Never heard from"}
          {via && device.connectivity_source !== "NONE" ? <span className="text-muted"> · via {via}</span> : null}
        </p>
        {every ? <Muted>{every}</Muted> : null}
        {reason ? <Muted>{reason}</Muted> : null}
      </StatusCard>

      <StatusCard title="Health" icon={FileCheck2}>
        <div className="flex flex-wrap gap-1.5">
          <HealthPill value={device.health} />
          {device.diagnostic_freshness === "NEVER_REPORTED" ? (
            <FreshnessPill value="NEVER_REPORTED" />
          ) : (
            <>
              <CheckPill status={device.diagnostic_verdict} label="Latest report" />
              <FreshnessPill value={device.diagnostic_freshness} />
            </>
          )}
        </div>
        {reportAge ? <p>Latest report {reportAge} old</p> : null}
        {service.length > 0 ? <Muted>Asks for service: {service.join(", ")}</Muted> : null}
      </StatusCard>

      <StatusCard title="Firmware" icon={Cpu}>
        <p className="break-all font-mono text-[12.5px] text-ink">{device.firmware_version ?? "Not reported"}</p>
        {device.pending_restart ? (
          <Note tone="info" title="Downloaded; runs after the next restart">
            {device.pending_restart} waits for restart
          </Note>
        ) : null}
        {update ? (
          <Note tone={update.tone}>{update.text}</Note>
        ) : (
          <Muted>No update reported yet.</Muted>
        )}
      </StatusCard>

      <StatusCard title="Attention" icon={AlertTriangle}>
        {reasons.length === 0 ? (
          <p>Nothing needs attention.</p>
        ) : (
          <ul className="space-y-1.5">
            {reasons.map((r) => (
              <li key={r} className="flex items-start gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-warning" />
                <span>
                  {attentionLabel(r)}
                  {r === "unit_key_clash" ? (
                    <span className="block text-[12px] text-muted">
                      A second board registered under this unit&apos;s id. Check with the device team before clearing its key.
                    </span>
                  ) : null}
                </span>
              </li>
            ))}
          </ul>
        )}
      </StatusCard>
    </div>
  );
}
