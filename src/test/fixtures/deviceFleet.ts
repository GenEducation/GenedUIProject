/**
 * SYNTHETIC fleet data for tests. Shaped from the backend's
 * `contracts/openapi/api.json` (`FleetRow`, `FleetStats`, `DeviceDetail`,
 * `DiagnosticReport`). No real unit, student or school: every id, name and
 * reading here is made up.
 */
import type {
  DeviceDetail,
  DiagnosticReport,
  DiagnosticView,
  FleetPage,
  FleetRow,
  FleetStats,
} from "@/features/admin/devices/types";

const base: FleetRow = {
  key: "synthetic-key",
  record: "CANONICAL",
  serial: null,
  derived_device_key: null,
  reported_device_id: null,
  label: null,
  device_model: null,
  provenance: null,
  mode: "UNASSIGNED",
  reported_mode: null,
  tenancy: "NONE",
  tenancy_reason: null,
  connectivity: "UNKNOWN",
  connectivity_source: "NONE",
  connectivity_reason: null,
  report_interval_seconds: null,
  online_within_seconds: null,
  health: "UNKNOWN",
  needs_service: [],
  health_source: "NONE",
  health_reported_at: null,
  diagnostic_freshness: "NEVER_REPORTED",
  diagnostic_verdict: null,
  diagnostic_age_seconds: null,
  last_seen_at: null,
  last_seen_source: null,
  first_seen_at: null,
  firmware_version: null,
  update_result: null,
  pending_restart: null,
  student_id: null,
  student_name: null,
  lab: null,
  needs_attention: false,
  attention_reasons: [],
};

export const row = (over: Partial<FleetRow>): FleetRow => ({ ...base, ...over });

/** A paired P4 on its own reports, with a crash on file. */
export const pairedBot = row({
  key: "11111111-1111-4111-8111-111111111111",
  serial: "synthetic0000aa01",
  reported_device_id: "P4-SYNTH00000A01",
  device_model: "esp32-p4",
  mode: "PERSONAL",
  reported_mode: "personal",
  connectivity: "ONLINE",
  connectivity_source: "HEALTH_REPORT",
  report_interval_seconds: 600,
  online_within_seconds: 1500,
  health: "NEEDS_SERVICE",
  health_source: "HEALTH_REPORT",
  diagnostic_freshness: "FRESH",
  diagnostic_verdict: "FAIL",
  diagnostic_age_seconds: 180,
  last_seen_at: "2026-12-09T10:00:00Z",
  last_seen_source: "HEALTH_REPORT",
  firmware_version: "0.6.0+synth01",
  update_result: "rolled_back:0.6.1+synth02",
  student_id: "22222222-2222-4222-8222-222222222222",
  student_name: "Synthetic Child",
  needs_attention: true,
  attention_reasons: ["diagnostic_fail"],
});

/** An unpaired P4 on its unit key, claimed twice. */
export const unpairedBot = row({
  key: "33333333-3333-4333-8333-333333333333",
  serial: "synthetic0000aa02",
  reported_device_id: "P4-SYNTH00000A02",
  connectivity: "ONLINE",
  connectivity_source: "HEALTH_REPORT",
  report_interval_seconds: 600,
  online_within_seconds: 1500,
  health: "OK",
  diagnostic_freshness: "FRESH",
  diagnostic_verdict: "PASS",
  diagnostic_age_seconds: 60,
  last_seen_at: "2026-12-09T10:05:00Z",
  firmware_version: "0.6.0+synth01",
  pending_restart: "0.6.2+synth03",
  needs_attention: true,
  attention_reasons: ["unit_key_clash"],
});

/** A lab unit in an active enrollment at a synthetic school. */
export const labUnit = row({
  key: "lab:44444444-4444-4444-8444-444444444444",
  record: "LEGACY_LAB",
  mode: "LAB",
  tenancy: "ACTIVE",
  connectivity: "OFFLINE",
  connectivity_source: "LAB_HEARTBEAT",
  last_seen_at: "2026-12-08T09:00:00Z",
  lab: {
    lab_device_id: "44444444-4444-4444-8444-444444444444",
    lab_id: "55555555-5555-4555-8555-555555555555",
    lab_name: "Synthetic School Lab",
    partner_id: "66666666-6666-4666-8666-666666666666",
    device_label: "Desk 4",
    hardware_id: "SYNTH-HW-4",
    is_spare: false,
    last_heartbeat_at: "2026-12-08T09:00:00Z",
    expired_at: null,
    revoked_at: null,
  },
  needs_attention: true,
  attention_reasons: ["offline_lab"],
});

/** Pre-registered, never heard from. */
export const neverReported = row({
  key: "77777777-7777-4777-8777-777777777777",
  serial: "synthetic0000aa03",
  label: "Bench spare",
  provenance: "PRE_PROVISIONED",
  connectivity_reason: "never_reported",
});

export const fleetPage = (items: FleetRow[], over: Partial<FleetPage> = {}): FleetPage => ({
  items,
  total: items.length,
  page: 1,
  page_size: 25,
  sort: "attention",
  diagnostic_stale_after_seconds: 1500,
  lab_heartbeat_grace_seconds: 120,
  ...over,
});

export const fleetStats: FleetStats = {
  total: 4,
  needs_attention: 3,
  revoked: 0,
  by_record: { CANONICAL: 3, LEGACY_LAB: 1 },
  by_mode: { PERSONAL: 1, LAB: 1, UNASSIGNED: 2 },
  by_connectivity: { ONLINE: 2, OFFLINE: 1, UNKNOWN: 1 },
  by_health: { OK: 1, NEEDS_SERVICE: 1, UNKNOWN: 2 },
  by_freshness: { FRESH: 2, NEVER_REPORTED: 2 },
  by_verdict: { FAIL: 1, PASS: 1, NONE: 2 },
  by_attention_reason: { diagnostic_fail: 1, unit_key_clash: 1, offline_lab: 1 },
  by_firmware: { "0.6.0+synth01": 2, NONE: 2 },
};

export const diagnostic: DiagnosticView = {
  serial: "synthetic0000aa01",
  device_key: "DEV-SYNT-0001",
  overall: "FAIL",
  tally: { PASS: 9, WARN: 1, FAIL: 1, INFO: 1 },
  findings: [
    {
      id: "system.crash",
      title: "Last crash",
      status: "FAIL",
      subsystem: "system",
      detail: "Synthetic: the last run ended in a crash.",
      next_step: "Synthetic: decode the crash address with this build's ELF.",
    },
    {
      id: "system.memory",
      title: "Memory",
      status: "WARN",
      subsystem: "system",
      detail: "Synthetic: the largest free block is small.",
      next_step: null,
    },
  ],
  findings_total: 2,
  freshness: "FRESH",
  age_seconds: 180,
  stale_after_seconds: 1500,
  collected_at: "2026-12-09T09:57:00Z",
  received_at: "2026-12-09T10:00:00Z",
  clock_synced: true,
  firmware_version: "0.6.0+synth01",
  deployed_version: null,
  tool_version: null,
  device_model: "esp32-p4",
  hostname: null,
  mode: "personal",
  redaction: null,
  schema_version: 1,
};

export const pairedBotDetail: DeviceDetail = {
  ...pairedBot,
  diagnostic,
  self_test_components: null,
  ip: null,
};

export const report: DiagnosticReport = {
  diagnostic,
  subsystems: [
    {
      subsystem: "system",
      worst_status: "FAIL",
      tally: { FAIL: 1, WARN: 1, PASS: 1 },
      metrics_included: true,
      checks: [
        {
          id: "system.crash",
          title: "Last crash",
          status: "FAIL",
          detail: "Synthetic: the last run ended in a crash.",
          next_step: "Synthetic: decode the crash address with this build's ELF.",
          permission_limited: false,
          metrics: { task: "synthetic_task", pc: "0x40000000" },
        },
        {
          id: "system.memory",
          title: "Memory",
          status: "WARN",
          detail: null,
          next_step: null,
          permission_limited: false,
        },
        {
          id: "system.synthetic_future_check",
          title: "A check the console has never heard of",
          status: "PASS",
          detail: null,
          next_step: null,
          permission_limited: false,
        },
      ],
    },
    {
      subsystem: "network",
      worst_status: "PASS",
      tally: { PASS: 1 },
      metrics_included: false,
      checks: [
        {
          id: "network.wifi",
          title: "Wi-Fi",
          status: "PASS",
          detail: null,
          next_step: null,
          permission_limited: false,
        },
      ],
    },
  ],
  other: [],
};
