import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, within, fireEvent } from "@testing-library/react";

import { ApiRequestError } from "@/utils/authFetch";
import { DeviceDetailView } from "../DeviceDetailView";
import {
  labUnit,
  neverReported,
  pairedBotDetail,
  report,
  unpairedBot,
} from "@/test/fixtures/deviceFleet";
import type { DeviceDetail } from "../../devices/types";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
  usePathname: () => "/admin/devices/x",
}));

const getDevice = vi.hoisted(() => vi.fn());
const getDeviceReport = vi.hoisted(() => vi.fn());
const getDeviceReportRaw = vi.hoisted(() => vi.fn());
vi.mock("../../adminService", () => ({ getDevice, getDeviceReport, getDeviceReportRaw }));

const detail = (over: Partial<DeviceDetail>): DeviceDetail => ({
  ...pairedBotDetail,
  ...over,
});

beforeEach(() => {
  getDevice.mockReset();
  getDeviceReport.mockReset();
  getDeviceReportRaw.mockReset();
  getDevice.mockResolvedValue(pairedBotDetail);
  getDeviceReport.mockResolvedValue(report);
});

describe("DeviceDetailView", () => {
  it("heads the page with the unit and whose it is", async () => {
    render(<DeviceDetailView deviceKey={pairedBotDetail.key} />);
    expect(await screen.findByRole("heading", { name: "P4-SYNTH00000A01" })).toBeInTheDocument();
    expect(screen.getByText(/Personal bot · Synthetic Child/)).toBeInTheDocument();
    expect(getDevice).toHaveBeenCalledWith(pairedBotDetail.key);
  });

  it("says how often it reports with the server's numbers", async () => {
    render(<DeviceDetailView deviceKey="k" />);
    expect(await screen.findByText("Reports every 10 min · online if heard within 25 min")).toBeInTheDocument();
  });

  it("shows findings with their next step", async () => {
    render(<DeviceDetailView deviceKey="k" />);
    const findings = (await screen.findByRole("heading", { name: "Findings" })).closest("section")!;
    expect(within(findings).getByText("Synthetic: the last run ended in a crash.")).toBeInTheDocument();
    expect(within(findings).getByText(/decode the crash address/)).toBeInTheDocument();
  });

  it("groups every check by subsystem, including one it has never heard of", async () => {
    render(<DeviceDetailView deviceKey="k" />);
    expect(await screen.findByText("A check the console has never heard of")).toBeInTheDocument();
    expect(screen.getByText("network")).toBeInTheDocument();
    expect(screen.getByText(/left out the readings for this subsystem/)).toBeInTheDocument();
  });

  it("shows the update state as the firmware wrote it", async () => {
    getDevice.mockResolvedValue(detail({ ...unpairedBot, diagnostic: null }));
    render(<DeviceDetailView deviceKey="k" />);
    expect(await screen.findByText("0.6.2+synth03 waits for restart")).toBeInTheDocument();
  });

  it("explains a unit-key clash and who may clear it, with no button to do so", async () => {
    getDevice.mockResolvedValue(detail({ ...unpairedBot, diagnostic: null }));
    render(<DeviceDetailView deviceKey="k" />);
    expect(await screen.findByText("Two boards claimed this unit")).toBeInTheDocument();
    expect(screen.getByText(/Check with the device team before clearing its key/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /clear/i })).not.toBeInTheDocument();
  });

  it("shows a lab unit's enrollment", async () => {
    getDevice.mockResolvedValue(detail({ ...labUnit, diagnostic: null }));
    render(<DeviceDetailView deviceKey="k" />);
    expect(await screen.findByText("Lab enrollment")).toBeInTheDocument();
    expect(screen.getAllByText("Synthetic School Lab").length).toBeGreaterThan(0);
    expect(screen.getByText("Desk 4", { selector: "dd" })).toBeInTheDocument();
  });

  it("does not ask for a report from a unit that never sent one", async () => {
    getDevice.mockResolvedValue(detail({ ...neverReported, diagnostic: null }));
    render(<DeviceDetailView deviceKey="k" />);
    expect(await screen.findByText("This unit has not sent a report yet.")).toBeInTheDocument();
    expect(getDeviceReport).not.toHaveBeenCalled();
    expect(screen.queryByText("Raw document")).not.toBeInTheDocument();
  });

  it("says when no unit has that key", async () => {
    getDevice.mockRejectedValue(
      new ApiRequestError({ status: 404, error_code: "NOT_FOUND", message: "Not found", request_id: "r", retryable: false, details: {} }),
    );
    render(<DeviceDetailView deviceKey="nope" />);
    expect(await screen.findByText("No device by that key.")).toBeInTheDocument();
  });

  it("shows other failures as an error, not as a missing unit", async () => {
    getDevice.mockRejectedValue(new Error("Gateway timeout"));
    render(<DeviceDetailView deviceKey="k" />);
    expect(await screen.findByText("Gateway timeout")).toBeInTheDocument();
  });

  it("survives a wrong-shaped 200", async () => {
    getDevice.mockResolvedValue("<html></html>");
    render(<DeviceDetailView deviceKey="k" />);
    expect(await screen.findByText(/unexpected format/)).toBeInTheDocument();
  });

  it("loads the raw document only on request, with evidence when asked", async () => {
    getDeviceReportRaw.mockResolvedValue({ schema: "gened-health/1" });
    render(<DeviceDetailView deviceKey="k" />);
    const raw = (await screen.findByText("Raw document")).closest("details")!;
    expect(getDeviceReportRaw).not.toHaveBeenCalled();
    fireEvent.click(within(raw).getByLabelText("Include raw evidence"));
    fireEvent.click(within(raw).getByRole("button", { name: /Load raw document/ }));
    expect(await within(raw).findByText(/gened-health\/1/)).toBeInTheDocument();
    expect(getDeviceReportRaw).toHaveBeenCalledWith(pairedBotDetail.key, true);
  });
});
