import { describe, it, expect } from "vitest";
import { deviceHref, deviceKeyFromSegment } from "../deviceRoute";

describe("deviceRoute", () => {
  it("encodes the key, which can carry a colon", () => {
    expect(deviceHref("lab:aaaa-1")).toBe("/admin/devices/lab%3Aaaaa-1");
    expect(deviceHref("personal:P4-E8F60AE38E0F")).toBe("/admin/devices/personal%3AP4-E8F60AE38E0F");
  });

  it("round-trips a key through the URL", () => {
    for (const key of ["lab:aaaa-1", "personal:P4-1", "8c2f0e4a-1b2c-4d5e-8f90-123456789abc", "DEV-1234 5678"]) {
      const segment = deviceHref(key).split("/")[3];
      expect(deviceKeyFromSegment(segment)).toBe(key);
    }
  });

  it("keeps a malformed escape as typed rather than throwing", () => {
    expect(deviceKeyFromSegment("%E0%A4%A")).toBe("%E0%A4%A");
  });
});
