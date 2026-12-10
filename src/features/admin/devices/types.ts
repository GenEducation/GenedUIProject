/**
 * The admin fleet, as the new backend serves it.
 *
 * Shaped from `contracts/openapi/api.json` in the backend repo (the models live
 * in `domains/devices/src/gened_devices/schemas.py`). One fleet, lab and
 * personal alike: a lab is a `mode`, not a second list.
 *
 * Every verdict here (mode, online, stale, needs attention) is the server's.
 * The console renders these values and never recomputes them.
 */

export type FleetMode = "LAB" | "PERSONAL" | "UNASSIGNED";
export type Connectivity = "ONLINE" | "OFFLINE" | "UNKNOWN";
export type Health = "OK" | "NEEDS_SERVICE" | "UNKNOWN";
export type Freshness = "FRESH" | "STALE" | "NEVER_REPORTED";
export type Tenancy = "ACTIVE" | "HISTORICAL" | "REVOKED" | "NONE";
export type FleetRecord = "CANONICAL" | "LEGACY_LAB" | "LEGACY_PERSONAL";
export type UpdateResultFilter = "ok" | "rolled_back" | "NONE";
export type FleetSort = "attention" | "last_seen" | "key";

/** A check's status in a gened-health document. Kept open: firmware may add one. */
export type CheckStatus =
  | "PASS"
  | "WARN"
  | "FAIL"
  | "UNKNOWN"
  | "STALE"
  | "EXPECTED"
  | "SKIP"
  | "INFO"
  | (string & {});

export interface LabContext {
  lab_device_id: string;
  lab_id: string;
  lab_name: string | null;
  partner_id: string;
  device_label: string;
  hardware_id: string;
  is_spare: boolean;
  last_heartbeat_at: string | null;
  expired_at: string | null;
  revoked_at: string | null;
}

export interface FleetRow {
  key: string;
  record: FleetRecord;
  serial: string | null;
  derived_device_key: string | null;
  reported_device_id: string | null;
  label: string | null;
  device_model: string | null;
  provenance: string | null;

  mode: FleetMode;
  reported_mode: string | null;
  tenancy: Tenancy;
  tenancy_reason: string | null;

  connectivity: Connectivity;
  connectivity_source: string;
  connectivity_reason: string | null;
  /** How often this unit reports, and how long it counts as online after one. Only for `HEALTH_REPORT`. */
  report_interval_seconds: number | null;
  online_within_seconds: number | null;

  health: Health;
  needs_service: string[];
  health_source: string;
  health_reported_at: string | null;

  diagnostic_freshness: Freshness;
  diagnostic_verdict: CheckStatus | null;
  diagnostic_age_seconds: number | null;

  last_seen_at: string | null;
  last_seen_source: string | null;
  first_seen_at: string | null;

  firmware_version: string | null;
  /** `ok:<version>` or `rolled_back:<version>`, as the firmware's OTA writes it. */
  update_result: string | null;
  /** A version downloaded and waiting for the next restart. */
  pending_restart: string | null;

  student_id: string | null;
  student_name: string | null;
  lab: LabContext | null;

  needs_attention: boolean;
  attention_reasons: string[];
}

export interface FleetPage {
  items: FleetRow[];
  total: number;
  page: number;
  page_size: number;
  sort: string;
  diagnostic_stale_after_seconds: number;
  lab_heartbeat_grace_seconds: number;
}

/** Counts for the whole fleet. Takes no filters. */
export interface FleetStats {
  total: number;
  needs_attention: number;
  revoked: number;
  by_record: Record<string, number>;
  by_mode: Record<string, number>;
  by_connectivity: Record<string, number>;
  by_health: Record<string, number>;
  by_freshness: Record<string, number>;
  by_verdict: Record<string, number>;
  by_attention_reason: Record<string, number>;
  by_firmware: Record<string, number>;
}

export interface DiagnosticFinding {
  id: string | null;
  title: string | null;
  status: CheckStatus | null;
  subsystem: string | null;
  detail: string | null;
  next_step: string | null;
}

/** The latest report, projected. */
export interface DiagnosticView {
  serial: string;
  device_key: string;
  overall: CheckStatus;
  tally: Record<string, number>;
  findings: DiagnosticFinding[];
  findings_total: number;
  freshness: Freshness;
  age_seconds: number | null;
  stale_after_seconds: number;
  collected_at: string | null;
  received_at: string | null;
  clock_synced: boolean | null;
  firmware_version: string | null;
  deployed_version: string | null;
  tool_version: string | null;
  device_model: string | null;
  hostname: string | null;
  mode: string | null;
  redaction: string | null;
  schema_version: number | null;
}

/** One component of an MQTT or lab self-test, as the device sent it. */
export interface HealthComponentReport {
  status?: string;
  detail?: string;
  metrics?: Record<string, unknown>;
  [key: string]: unknown;
}

export interface DeviceDetail extends FleetRow {
  diagnostic: DiagnosticView | null;
  self_test_components: Record<string, HealthComponentReport> | null;
  ip: string | null;
}

export interface ReportCheck {
  id: string;
  title: string | null;
  status: CheckStatus | null;
  detail: string | null;
  next_step: string | null;
  error?: unknown;
  metrics?: unknown;
  permission_limited: boolean;
}

export interface ReportSubsystem {
  subsystem: string;
  worst_status: CheckStatus;
  tally: Record<string, number>;
  metrics_included: boolean;
  checks: ReportCheck[];
}

/** Every check in the latest report, grouped by the subsystem the device named. */
export interface DiagnosticReport {
  diagnostic: DiagnosticView;
  subsystems: ReportSubsystem[];
  other: ReportCheck[];
}

/** The filters `GET /admin/devices` takes. Paging and filtering happen on the server. */
export interface FleetQuery {
  q?: string;
  mode?: FleetMode;
  connectivity?: Connectivity;
  health?: Health;
  freshness?: Freshness;
  verdict?: string;
  /** An exact version, or `NONE` for units that never said. */
  firmware?: string;
  update_result?: UpdateResultFilter;
  needs_attention?: boolean;
  partner_id?: string;
  include_revoked?: boolean;
  sort?: FleetSort;
  page?: number;
  page_size?: number;
}

export interface RegisterDevicePayload {
  serial: string;
  label?: string;
  device_model?: string;
}
