import { RelativeTime } from "@/components/shared/RelativeTime";
import { Card } from "../Card";
import { Fact, ModePill, RECORD_LABEL, TENANCY_REASON, TenancyPill } from "../canonicalBadges";
import type { DeviceDetail } from "../types";

const When = ({ value }: { value: string | null }) =>
  value ? <RelativeTime value={value} /> : null;

/** Who the unit is, and whose: its ids, its owner, and where the server heard it from. */
export function FactsSection({ device }: { device: DeviceDetail }) {
  const lab = device.lab;
  return (
    <Card title="About this unit" subtitle="Its ids, who it belongs to, and how the server knows it">
      <dl className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
        <Fact label="Mode">
          <ModePill value={device.mode} />
        </Fact>
        <Fact label="Student">{device.student_name ?? (device.student_id ? "Name not on file" : null)}</Fact>
        <Fact label="Reported as">{device.reported_mode}</Fact>

        <Fact label="Device id" mono>
          {device.reported_device_id}
        </Fact>
        <Fact label="Serial" mono>
          {device.serial}
        </Fact>
        <Fact label="Device key" mono>
          {device.derived_device_key}
        </Fact>

        <Fact label="Model">{device.device_model}</Fact>
        <Fact label="Record">{RECORD_LABEL[device.record] ?? device.record}</Fact>
        <Fact label="Registered">{device.provenance?.replaceAll("_", " ").toLowerCase() ?? null}</Fact>

        <Fact label="First seen">
          <When value={device.first_seen_at} />
        </Fact>
        <Fact label="Last seen">
          {device.last_seen_at ? (
            <>
              <RelativeTime value={device.last_seen_at} />
              {device.last_seen_source ? (
                <span className="text-muted"> · {device.last_seen_source.replaceAll("_", " ").toLowerCase()}</span>
              ) : null}
            </>
          ) : null}
        </Fact>
        <Fact label="Address the server saw" mono>
          {device.ip}
        </Fact>

        <Fact label="Fleet key" mono>
          {device.key}
        </Fact>
      </dl>

      {lab || device.tenancy !== "NONE" ? (
        <div className="mt-5 border-t border-dashed border-border pt-5">
          <p className="mb-3 text-[10.5px] font-bold uppercase tracking-[0.1em] text-muted">Lab enrollment</p>
          <dl className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
            <Fact label="Tenancy">
              <span className="flex flex-wrap items-center gap-2">
                <TenancyPill value={device.tenancy} />
                {device.tenancy_reason ? (
                  <span className="text-[12.5px] text-muted">
                    {TENANCY_REASON[device.tenancy_reason] ?? device.tenancy_reason}
                  </span>
                ) : null}
              </span>
            </Fact>
            {lab ? (
              <>
                <Fact label="Lab">{lab.lab_name ?? lab.lab_id}</Fact>
                <Fact label="Desk">
                  {lab.device_label}
                  {lab.is_spare ? <span className="text-muted"> · spare</span> : null}
                </Fact>
                <Fact label="Hardware id" mono>
                  {lab.hardware_id}
                </Fact>
                <Fact label="Last heartbeat">
                  <When value={lab.last_heartbeat_at} />
                </Fact>
                <Fact label="Partner" mono>
                  {lab.partner_id}
                </Fact>
              </>
            ) : null}
          </dl>
        </div>
      ) : null}
    </Card>
  );
}
