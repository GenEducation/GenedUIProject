"use client";

import Link from "next/link";
import { ArrowLeft, RefreshCw, SearchX } from "lucide-react";

import { Button } from "@/components/ui/Button";
import { RelativeTime } from "@/components/shared/RelativeTime";
import { usePolling } from "@/hooks/usePolling";
import { ApiRequestError } from "@/utils/authFetch";
import { getDevice, getDeviceReport } from "../adminService";
import { PageHeader } from "./ui/PageHeader";
import { EmptyState, ErrorNote } from "./ui/EmptyState";
import { unitName, unitOwner } from "./FleetTable";
import { StatusCards } from "../devices/detail/StatusCards";
import { FindingsSection } from "../devices/detail/FindingsSection";
import { FactsSection } from "../devices/detail/FactsSection";
import { Card } from "../devices/Card";
import { Disclosure } from "../devices/Disclosure";
import { ComponentRow } from "../devices/ComponentRow";
import { InventorySection } from "../devices/InventorySection";
import { RawDocumentSection } from "../devices/RawDocumentSection";
import { MODE_LABEL } from "../devices/canonicalBadges";
import { lastFleetHref } from "../devices/fleetQueryUrl";
import type { DeviceDetail, DiagnosticReport } from "../devices/types";

interface Loaded {
  device: DeviceDetail | null;
  report: DiagnosticReport | null;
}

const isDevice = (v: unknown): v is DeviceDetail =>
  typeof v === "object" && v !== null && typeof (v as { key?: unknown }).key === "string";

async function load(key: string): Promise<Loaded> {
  let device: DeviceDetail | null;
  try {
    const body = await getDevice(key);
    if (!isDevice(body)) throw new Error("The server returned this device in an unexpected format.");
    device = body;
  } catch (e) {
    if (e instanceof ApiRequestError && e.status === 404) return { device: null, report: null };
    throw e;
  }
  // A unit that never reported has no report; that is a state, not a failure.
  const report = device.diagnostic_freshness === "NEVER_REPORTED" ? null : await getDeviceReport(key);
  return { device, report };
}

/** Admin › Hardware › Devices › one unit. */
export function DeviceDetailView({ deviceKey }: { deviceKey: string }) {
  const { data, error, isLoading, isRefreshing, lastUpdatedAt, refresh } = usePolling(
    () => load(deviceKey),
    60_000,
  );

  const back = (
    <Link
      // Back to the list as it was left: its filters and page live in its URL.
      href={lastFleetHref()}
      className="mb-4 inline-flex items-center gap-1.5 text-[13px] font-bold text-emerald hover:underline"
    >
      <ArrowLeft size={15} /> All devices
    </Link>
  );

  if (isLoading) {
    return (
      <div aria-busy="true">
        {back}
        <span className="sr-only">Loading…</span>
        <div className="mb-6 h-12 w-72 animate-pulse rounded-xl bg-emerald/[0.06]" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-36 animate-pulse rounded-2xl bg-emerald/[0.06]" />
          ))}
        </div>
      </div>
    );
  }

  if (!data?.device) {
    return (
      <div>
        {back}
        {error ? (
          <ErrorNote>{error}</ErrorNote>
        ) : (
          <EmptyState
            icon={SearchX}
            title="No device by that key."
            body={`The fleet has no unit called “${deviceKey}”. It may have been removed, or the link is wrong.`}
          />
        )}
      </div>
    );
  }

  const { device, report } = data;
  const { primary, id } = unitName(device);
  const components = device.self_test_components ?? null;
  const componentNames = components && typeof components === "object" ? Object.keys(components) : [];

  return (
    <div>
      {back}
      <PageHeader
        title={primary}
        subtitle={
          <>
            {MODE_LABEL[device.mode] ?? device.mode} · {unitOwner(device)}
            {id ? <span className="ml-2 font-mono text-[12.5px] text-muted-light">{id}</span> : null}
          </>
        }
        actions={
          <>
            {lastUpdatedAt ? (
              <span className="hidden text-[12.5px] text-muted sm:inline">
                <>Updated{" "}<RelativeTime value={lastUpdatedAt} className="lowercase" /></>
              </span>
            ) : null}
            <Button
              variant="outline"
              leadingIcon={<RefreshCw size={15} className={isRefreshing ? "animate-spin" : undefined} />}
              onClick={refresh}
            >
              Refresh
            </Button>
          </>
        }
      />

      {error ? (
        <div className="mb-4">
          <ErrorNote>{error}</ErrorNote>
        </div>
      ) : null}

      <StatusCards device={device} />

      <div className="space-y-4 sm:space-y-5">
        {device.diagnostic ? <FindingsSection diagnostic={device.diagnostic} /> : null}

        {report ? (
          <Card title="All checks" subtitle="Every check in the latest report, by subsystem">
            <InventorySection report={report} />
          </Card>
        ) : device.diagnostic_freshness === "NEVER_REPORTED" ? (
          <Card title="All checks" subtitle="This unit has not sent a report yet.">
            {null}
          </Card>
        ) : null}

        {componentNames.length > 0 ? (
          <Card title="Self-test" subtitle="The components its own self-test reported">
            <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
              {componentNames.map((name) => (
                <ComponentRow key={name} name={name} report={components![name]} />
              ))}
            </div>
          </Card>
        ) : null}

        <FactsSection device={device} />

        {device.diagnostic_freshness !== "NEVER_REPORTED" ? (
          <Disclosure
            title="Raw document"
            subtitle="The stored report as the device sent it, redacted by the server. Every load is logged."
          >
            <RawDocumentSection deviceKey={device.key} />
          </Disclosure>
        ) : null}
      </div>
    </div>
  );
}
