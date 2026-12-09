import { ApiRequestError, authFetch } from "@/utils/authFetch";
import { adminUrl, type AdminMethod } from "./adminApiRouting";
import type { EducationBoard } from "@/types/education";
import type {
  DeviceDetail,
  DiagnosticReport,
  FleetPage,
  FleetQuery,
  FleetRow,
  FleetStats,
  RegisterDevicePayload,
} from "./devices/types";

// Where each call goes is adminApiRouting's decision, not this module's --
// see that file for the group table and why the default is always the MVP.

// ── Types ──────────────────────────────────────────────────────

export type Role = "STUDENT" | "PARENT" | "PARTNER" | "TEACHER" | "ADMIN";
export type Plan = "FREE" | "PRO";

export interface AdminUser {
  id: string;
  username: string;
  email: string;
  role: Role;
  plan: Plan;
  plan_expires_at: string | null;
}

export interface PaginatedUsers {
  items: AdminUser[];
  total: number;
  page: number;
  page_size: number;
}

export interface AdminStats {
  users_total: number;
  students: number;
  parents: number;
  partners: number;
  teachers: number;
  admins: number;
  plan_free: number;
  plan_pro: number;
  enrollments_total: number;
  enrollments_pending: number;
  teacher_links_total: number;
  teacher_links_pending: number;
  agents_total: number;
  ingestions_total: number;
}

export interface Enrollment {
  student_id: string;
  partner_id: string;
  student_username: string | null;
  partner_organization: string | null;
  status: string;
  created_at: string;
  updated_at: string;
}

export interface AdminAgent {
  id: string;
  name: string;
  subject: string;
  grade: number | null;
  document_title: string | null;
  is_available: boolean;
  owner_partner_id: string | null;
  owner_name: string | null;
}

export interface StudentRow {
  id: string;
  username: string;
  email: string;
  name: string | null;
  age: number | null;
  grade: number | null;
  school_board: EducationBoard;
  parent_email: string | null;
  plan: Plan;
}

export interface ParentRow {
  id: string;
  username: string;
  email: string;
  phone: string | null;
  student_count: number;
}

export interface PartnerRow {
  id: string;
  username: string;
  email: string;
  organization: string | null;
  website: string | null;
  board: EducationBoard;
  student_count: number;
}

export interface TeacherRow {
  id: string;
  username: string;
  email: string;
  full_name: string | null;
  subjects: string[];
  title: string | null;
  partner_id: string | null;
  partner_org: string | null;
  board: EducationBoard;
  student_count: number;
  plan: Plan;
}

export interface Assignment {
  teacher_id: string;
  student_id: string;
  teacher_name: string | null;
  student_username: string | null;
  subject: string | null;
  status: string;
  created_at: string;
  updated_at: string;
}

/**
 * A row of the MVP's `partner_ingestions` table. Read only while the
 * `ingestions` group is off; the new backend has no such table.
 */
export interface Ingestion {
  id: string;
  partner_id: string | null;
  partner_name: string | null;
  document_title: string;
  subject: string;
  grade: number;
  board: string;
  document_type: string;
  chunks_created: number;
  status: string;
  ingested_at: string;
}

/** How far a run has got, for the progress column. */
export interface SourceProgress {
  stage: string;
  step: number;
  steps: number;
  done: number;
  total: number;
  percent: number;
  updated_at: string;
}

/**
 * A chapter source as the new backend lists it: the real unit of ingestion
 * there, which is a chapter of a partner's book rather than a document.
 *
 * Deliberately not reshaped to look like `Ingestion`. There is no chunk count
 * and no document type to map onto, and a run here has a state and a stage the
 * old screen could not show; pretending otherwise would be inventing data.
 */
export interface SourceIngestion {
  source_id: string;
  partner_id: string;
  partner_org: string | null;
  board: string;
  publisher: string;
  subject: string;
  grade: number;
  book_title: string;
  edition_label: string;
  chapter: { ordinal: number; title: string; first_pdf_page: number; last_pdf_page: number };
  pdf_file_name: string;
  page_count: number;
  state: "registered" | "queued" | "running" | "review_needed" | "invalid" | "ready" | "failed";
  detail: string | null;
  questions: number;
  progress: SourceProgress | null;
  outcome: { next_step: string; can_run_again: boolean };
  queued_at: string | null;
  started_at: string | null;
  finished_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface SourceIngestionPage {
  items: SourceIngestion[];
  total_count: number;
  limit: number;
  offset: number;
}

export interface ListIngestionsQuery {
  limit?: number;
  offset?: number;
}

interface CreateUserBase {
  email: string;
  password: string;
  username?: string;
}

export type CreateUserPayload =
  | (CreateUserBase & {
      role: "STUDENT";
      age?: number;
      grade?: number;
      parent_email?: string;
      partner_id?: string;
    })
  | (CreateUserBase & {
      role: "PARENT";
      phone?: string;
    })
  | (CreateUserBase & {
      role: "PARTNER";
      organization?: string;
      website?: string;
      board: EducationBoard;
    })
  | (CreateUserBase & {
      role: "TEACHER";
      partner_id: string;
      full_name?: string;
      subjects?: string[];
      title?: string;
    });

// ── Helpers ────────────────────────────────────────────────────

async function getJson<T>(path: string): Promise<T> {
  const res = await authFetch(adminUrl(path, "GET"));
  return res.json();
}

async function send<T>(
  path: string,
  method: Extract<AdminMethod, "POST" | "PATCH" | "DELETE">,
  body?: unknown,
): Promise<T> {
  const res = await authFetch(adminUrl(path, method), {
    method,
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  return res.json();
}

// ── Stats ──────────────────────────────────────────────────────

export const getStats = () => getJson<AdminStats>("/admin/stats");

// ── Users ──────────────────────────────────────────────────────

export interface ListUsersQuery {
  role?: string;
  q?: string;
  page?: number;
  /** Server maximum is 200; larger values are rejected with a 422. */
  pageSize?: number;
}

export function listUsers(params: ListUsersQuery = {}): Promise<PaginatedUsers> {
  const qs = new URLSearchParams();
  if (params.role) qs.set("role", params.role);
  if (params.q) qs.set("q", params.q);
  qs.set("page", String(params.page ?? 1));
  qs.set("page_size", String(params.pageSize ?? 25));
  return getJson<PaginatedUsers>(`/admin/users?${qs.toString()}`);
}

export const getUser = (id: string) => getJson<Record<string, unknown>>(`/admin/users/${id}`);

export const createUser = (payload: CreateUserPayload) =>
  send<Record<string, unknown>>("/admin/users", "POST", payload);

export const updateUser = (
  id: string,
  payload: Partial<Pick<AdminUser, "username" | "email" | "role" | "plan" | "plan_expires_at">>,
) => send<{ message: string }>(`/admin/users/${id}`, "PATCH", payload);

export const deleteUser = (id: string) =>
  send<{ message: string }>(`/admin/users/${id}`, "DELETE");

// ── Partners / Students ────────────────────────────────────────

export const listPartners = () => getJson<PartnerRow[]>("/admin/partners");
export const listStudents = () => getJson<StudentRow[]>("/admin/students");
export const listParents = () => getJson<ParentRow[]>("/admin/parents");

export const updateStudent = (
  id: string,
  payload: { name?: string; age?: number; grade?: number; parent_email?: string },
) => send<{ message: string }>(`/admin/students/${id}`, "PATCH", payload);

export const updateParent = (id: string, payload: { phone?: string }) =>
  send<{ message: string }>(`/admin/parents/${id}`, "PATCH", payload);

export const updatePartner = (
  id: string,
  payload: {
    organization?: string;
    website?: string;
    enable_teachers?: boolean;
    allow_transcript_access?: boolean;
    board?: EducationBoard;
  },
) => send<{ message: string }>(`/admin/partners/${id}`, "PATCH", payload);

// ── Teachers ───────────────────────────────────────────────────

export const listTeachers = () => getJson<TeacherRow[]>("/admin/teachers");

export const updateTeacher = (
  id: string,
  payload: { full_name?: string; subjects?: string[]; title?: string; partner_id?: string },
) => send<{ message: string }>(`/admin/teachers/${id}`, "PATCH", payload);

// ── Teacher<->Student assignments ──────────────────────────────

export const listAssignments = () => getJson<Assignment[]>("/admin/teacher-students");

export const updateAssignment = (
  teacherId: string,
  studentId: string,
  payload: { status: string; subject?: string; cascade?: boolean },
) =>
  send<{ message: string }>(
    `/admin/teacher-students/${teacherId}/${studentId}`,
    "PATCH",
    payload,
  );

// ── Enrollments ────────────────────────────────────────────────

export const listEnrollments = () => getJson<Enrollment[]>("/admin/enrollments");

export const updateEnrollment = (studentId: string, partnerId: string, status: string) =>
  send<{ message: string }>(
    `/admin/enrollments/${studentId}/${partnerId}`,
    "PATCH",
    { status },
  );

// ── Agents ─────────────────────────────────────────────────────

export const listAgents = () => getJson<AdminAgent[]>("/admin/agents");

export const updateAgent = (
  id: string,
  payload: { name?: string; is_available?: boolean },
) => send<{ message: string }>(`/admin/agents/${id}`, "PATCH", payload);

export const deleteAgent = (id: string) =>
  send<{ message: string }>(`/admin/agents/${id}`, "DELETE");

// ── Ingestions ─────────────────────────────────────────────────

/** The MVP's list. Used only while the `ingestions` group is off. */
export const listIngestions = () => getJson<Ingestion[]>("/admin/ingestions");

/**
 * One page of the new backend's chapter sources.
 *
 * Same path as `listIngestions`, so the routing table needs no second rule —
 * but a different shape, which is why `SourceIngestionsView` and the old view
 * are two components rather than one with a branch inside it.
 */
export function listSourceIngestions(params: ListIngestionsQuery = {}): Promise<SourceIngestionPage> {
  const qs = new URLSearchParams();
  qs.set("limit", String(params.limit ?? 50));
  qs.set("offset", String(params.offset ?? 0));
  return getJson<SourceIngestionPage>(`/admin/ingestions?${qs.toString()}`);
}

// ── Custom wake-word models ────────────────────────────────────

export interface WakewordModel {
  id: string;
  user_id: string | null;
  user_email: string | null;
  user_name: string | null;
  device_id: string | null;
  phrase: string;
  model_name: string;
  model_size: string;
  status: string;
  progress: number;
  model_num_bytes: number | null;
  model_sha256: string | null;
  has_report: boolean;
  error_code: string | null;
  error_message: string | null;
  created_at: string | null;
  updated_at: string | null;
}

export interface WakewordReport {
  job_id: string;
  model_name: string;
  report_md: string | null;
  report_json: Record<string, unknown> | null;
}

export const listWakewordModels = () =>
  getJson<WakewordModel[]>("/admin/wakeword-models");

export const getWakewordReport = (jobId: string) =>
  getJson<WakewordReport>(`/admin/wakeword-models/${jobId}/report`);

/** Download a trained ONNX (authed → blob → save). */
export async function downloadWakewordModel(jobId: string, modelName: string): Promise<void> {
  const res = await authFetch(
    adminUrl(`/admin/wakeword-models/${jobId}/download`, "GET"),
  );
  if (!res.ok) throw new Error("Failed to download model");
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${modelName}.onnx`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

// ── Device fleet (the new backend's /admin/devices) ────────────
//
// One fleet, lab and personal alike. Filtering, sorting and paging happen on
// the server; every verdict in these responses is the server's.

const devicePath = (key: string) => `/admin/devices/${encodeURIComponent(key)}`;

/** One page of the fleet. Sends only the parameters the contract names. */
export function listFleet(query: FleetQuery = {}): Promise<FleetPage> {
  const qs = new URLSearchParams();
  const put = (name: string, value: string | number | boolean | undefined) => {
    if (value !== undefined && value !== "") qs.set(name, String(value));
  };
  put("q", query.q?.trim());
  put("mode", query.mode);
  put("connectivity", query.connectivity);
  put("health", query.health);
  put("freshness", query.freshness);
  put("verdict", query.verdict);
  put("firmware", query.firmware);
  put("update_result", query.update_result);
  put("needs_attention", query.needs_attention);
  put("partner_id", query.partner_id);
  if (query.include_revoked) put("include_revoked", true);
  put("sort", query.sort ?? "attention");
  put("page", query.page ?? 1);
  put("page_size", query.page_size ?? 25);
  return getJson<FleetPage>(`/admin/devices?${qs.toString()}`);
}

/** Counts for the whole fleet (no filters). */
export const getFleetStats = () => getJson<FleetStats>("/admin/devices/stats");

/** One unit. `key` is the row's `key`; a serial, `DEV-` key or reported id also resolves. */
export const getDevice = (key: string) => getJson<DeviceDetail>(devicePath(key));

/** Every check of the latest report, by subsystem. `null` when the unit has never reported. */
export async function getDeviceReport(key: string): Promise<DiagnosticReport | null> {
  try {
    return await getJson<DiagnosticReport>(`${devicePath(key)}/report`);
  } catch (e) {
    if (e instanceof ApiRequestError && e.status === 404) return null;
    throw e;
  }
}

/**
 * The stored document, redacted by the server. `evidence` adds each check's raw
 * evidence. The server logs every read.
 */
export const getDeviceReportRaw = (key: string, evidence = false) =>
  getJson<Record<string, unknown>>(
    `${devicePath(key)}/diagnostic/raw${evidence ? "?evidence=true" : ""}`,
  );

/** Pre-register a unit by its serial, before it first reports. */
export const registerDevice = (body: RegisterDevicePayload) =>
  send<FleetRow>("/admin/devices", "POST", body);

// ── Bulk import ────────────────────────────────────────────────

export type ImportRole = "STUDENT" | "PARENT" | "PARTNER" | "TEACHER";

export interface ImportRowResult {
  row: number;
  role: string | null;
  email: string | null;
  username: string | null;
  status: "valid" | "created" | "skipped" | "error";
  linked_partner: string | null;
  linked_teacher: string | null;
  generated_password: string | null;
  messages: string[];
}

export interface ImportSummary {
  dry_run: boolean;
  role: string;
  total: number;
  valid: number;
  invalid: number;
  created: number;
  skipped: number;
  failed: number;
  rows: ImportRowResult[];
}

export interface ImportContext {
  type: "partner" | "teacher" | "student";
  id: string;
}

/** Download the per-role template (authed → fetch as blob, then save). */
export async function downloadImportTemplate(role: ImportRole): Promise<void> {
  // Routed by the WRITE rule despite being a GET, so the template and the
  // upload that consumes it always come from the same backend.
  const res = await authFetch(
    adminUrl(`/admin/users/import/template?role=${encodeURIComponent(role)}`, "GET"),
  );
  if (!res.ok) throw new Error("Failed to download template");
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `gened_${role.toLowerCase()}_import_template.xlsx`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export async function importUsers(
  file: File,
  opts: {
    role: ImportRole;
    dryRun: boolean;
    sendWelcome?: boolean;
    context?: ImportContext;
  },
): Promise<ImportSummary> {
  const qs = new URLSearchParams();
  qs.set("role", opts.role);
  qs.set("dry_run", String(opts.dryRun));
  qs.set("send_welcome", String(opts.sendWelcome ?? true));
  if (opts.context) {
    qs.set("context_type", opts.context.type);
    qs.set("context_id", opts.context.id);
  }
  const form = new FormData();
  form.append("file", file);
  const res = await authFetch(adminUrl(`/admin/users/import?${qs.toString()}`, "POST"), {
    method: "POST",
    body: form,
  });
  return res.json();
}
