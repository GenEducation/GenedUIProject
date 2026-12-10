import { afterEach, describe, expect, it, vi } from "vitest";
import {
  MAINTENANCE_COPY,
  MAINTENANCE_ROUTES,
  isMaintenanceRoute,
} from "../maintenance";

describe("isMaintenanceRoute", () => {
  it.each(MAINTENANCE_ROUTES)("gates %s exactly", (route) => {
    expect(isMaintenanceRoute(route)).toBe(true);
  });

  it("gates the nested device detail route", () => {
    expect(isMaintenanceRoute("/admin/devices/DEV-1234-5678")).toBe(true);
  });

  it("gates a device key that arrives percent-encoded", () => {
    expect(isMaintenanceRoute("/admin/devices/serial%3ADEV-1")).toBe(true);
  });

  it.each(["/admin", "/admin/users", "/admin/analytics", "/admin/ingestions"])(
    "leaves %s alone",
    (route) => {
      expect(isMaintenanceRoute(route)).toBe(false);
    },
  );

  // The reason matching is segment-aware rather than a bare startsWith: a
  // sibling route sharing a prefix is a different screen.
  it("does not gate a sibling route that merely shares a prefix", () => {
    expect(isMaintenanceRoute("/admin/devices-archive")).toBe(false);
    expect(isMaintenanceRoute("/admin/agents-v2")).toBe(false);
  });
});

describe("MAINTENANCE_COPY", () => {
  it("says what is wrong and that nothing was lost", () => {
    expect(MAINTENANCE_COPY.title).toMatch(/maintenance/i);
    expect(MAINTENANCE_COPY.body).toMatch(/new backend/i);
  });
});

/**
 * The fleet is rebuilt on the new backend only, so its gate follows the
 * `devices` routing group: off, the screens stay under maintenance exactly as
 * before; on, they open. Env is read at module load, hence the re-import.
 */
describe("the device fleet follows the devices routing group", () => {
  async function load(groups: string) {
    vi.resetModules();
    vi.stubEnv("NEXT_PUBLIC_ADMIN_API_URL", "https://new.example");
    vi.stubEnv("NEXT_PUBLIC_ADMIN_BACKEND_GROUPS", groups);
    return import("../maintenance");
  }

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("stays gated while the group is off", async () => {
    const m = await load("accounts,schools");
    expect(m.isMaintenanceRoute("/admin/devices")).toBe(true);
    expect(m.isMaintenanceRoute("/admin/devices/lab%3A123")).toBe(true);
  });

  it("opens the list and the detail route when the group is on", async () => {
    const m = await load("accounts,devices");
    expect(m.isMaintenanceRoute("/admin/devices")).toBe(false);
    expect(m.isMaintenanceRoute("/admin/devices/lab%3A123")).toBe(false);
  });

  it("keeps the screens that are not moving gated whatever the groups", async () => {
    const m = await load("accounts,schools,analytics,ingestions,devices");
    expect(m.isMaintenanceRoute("/admin/agents")).toBe(true);
    expect(m.isMaintenanceRoute("/admin/wakeword-models")).toBe(true);
  });
});
