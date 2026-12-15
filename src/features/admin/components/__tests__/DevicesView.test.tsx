import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";

import { DevicesView } from "../DevicesView";
import { fleetPage, fleetStats, pairedBot, labUnit } from "@/test/fixtures/deviceFleet";

const push = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push }),
  usePathname: () => "/admin/devices",
}));

const listFleet = vi.hoisted(() => vi.fn());
const getFleetStats = vi.hoisted(() => vi.fn());
const registerDevice = vi.hoisted(() => vi.fn());
vi.mock("../../adminService", () => ({ listFleet, getFleetStats, registerDevice }));

const writes = vi.hoisted(() => ({ on: false }));
vi.mock("../../adminApiRouting", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../adminApiRouting")>()),
  writesNewBackend: () => writes.on,
}));

vi.mock("../ui/useMediaQuery", () => ({ useMediaQuery: () => true }));

beforeEach(() => {
  // The list writes its query into the address bar; each test starts from the bare list.
  window.history.replaceState(null, "", "/admin/devices");
  sessionStorage.clear();
  writes.on = false;
  registerDevice.mockReset();
  push.mockReset();
  listFleet.mockReset();
  getFleetStats.mockReset();
  listFleet.mockResolvedValue(fleetPage([pairedBot, labUnit]));
  getFleetStats.mockResolvedValue(fleetStats);
});

describe("DevicesView", () => {
  it("shows the server's counts and the first page, problems first", async () => {
    render(<DevicesView />);
    expect(await screen.findByText("P4-SYNTH00000A01")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Needs attention 3/i })).toBeInTheDocument();
    expect(listFleet).toHaveBeenCalledWith({ sort: "attention", page: 1, page_size: 25 });
  });

  it("states the server's stale and grace windows rather than its own", async () => {
    render(<DevicesView />);
    expect(await screen.findByText(/stale after 25 min/)).toBeInTheDocument();
    expect(screen.getByText(/online for 2 min after its last heartbeat/)).toBeInTheDocument();
  });

  it("applies a filter from the overview, alone", async () => {
    render(<DevicesView />);
    await screen.findByText("P4-SYNTH00000A01");
    fireEvent.click(screen.getByRole("button", { name: /Offline 1/ }));
    await waitFor(() =>
      expect(listFleet).toHaveBeenLastCalledWith({ sort: "attention", page_size: 25, page: 1, connectivity: "OFFLINE" }),
    );
  });

  it("filters by firmware from the firmware card", async () => {
    render(<DevicesView />);
    await screen.findByText("P4-SYNTH00000A01");
    fireEvent.click(screen.getByRole("button", { name: /0\.6\.0\+synth01/ }));
    await waitFor(() => expect(listFleet).toHaveBeenLastCalledWith(expect.objectContaining({ firmware: "0.6.0+synth01" })));
  });

  /**
   * On 4 Oct a stats body without `by_connectivity` threw during render and
   * unmounted the whole route (fixed in 1914ade). The fleet must survive that.
   */
  it("survives a stats 200 with the wrong body", async () => {
    getFleetStats.mockResolvedValue({ total: "many", by_connectivity: null, by_firmware: [1, 2] });
    render(<DevicesView />);
    expect(await screen.findByText("P4-SYNTH00000A01")).toBeInTheDocument();
    expect(screen.getByText("Units")).toBeInTheDocument();
  });

  it("says so when stats are not an object at all, and still lists the fleet", async () => {
    getFleetStats.mockResolvedValue("<html>proxy error</html>");
    render(<DevicesView />);
    expect(await screen.findByText(/fleet counts in an unexpected format/)).toBeInTheDocument();
    expect(screen.getByText("P4-SYNTH00000A01")).toBeInTheDocument();
  });

  it("says so when the list is not a list", async () => {
    listFleet.mockResolvedValue({ items: "nope" });
    render(<DevicesView />);
    expect(await screen.findByText(/device list in an unexpected format/)).toBeInTheDocument();
  });

  it("shows a failed request without taking the page down", async () => {
    listFleet.mockRejectedValue(new Error("Gateway timeout"));
    render(<DevicesView />);
    expect(await screen.findByText("Gateway timeout")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Devices" })).toBeInTheDocument();
    // A failed load is never shown as an empty fleet.
    expect(screen.queryByText("No devices yet.")).not.toBeInTheDocument();
    expect(screen.getByText("The device list did not load.")).toBeInTheDocument();
  });

  it("keeps only the newest answer when filters change mid-request", async () => {
    let slow!: (v: unknown) => void;
    listFleet.mockReturnValueOnce(new Promise((r) => (slow = r)));
    listFleet.mockResolvedValueOnce(fleetPage([labUnit]));
    render(<DevicesView />);
    fireEvent.click(await screen.findByRole("tab", { name: /Lab units/ }));
    expect(await screen.findByText("Desk 4")).toBeInTheDocument();
    slow(fleetPage([pairedBot]));
    await new Promise((r) => setTimeout(r, 0));
    expect(screen.queryByText("P4-SYNTH00000A01")).not.toBeInTheDocument();
  });

  it("starts from the filters in the address bar, so back from a unit keeps them", async () => {
    window.history.replaceState(null, "", "/admin/devices?connectivity=OFFLINE&page=2");
    render(<DevicesView />);
    await screen.findByText("P4-SYNTH00000A01");
    expect(listFleet).toHaveBeenCalledWith({ connectivity: "OFFLINE", sort: "attention", page: 2, page_size: 25 });
  });

  it("writes a filter into the address bar and remembers it for the detail page", async () => {
    render(<DevicesView />);
    await screen.findByText("P4-SYNTH00000A01");
    fireEvent.click(screen.getByRole("button", { name: /Offline 1/ }));
    await waitFor(() => expect(window.location.search).toBe("?connectivity=OFFLINE"));
    expect(sessionStorage.getItem("gened_admin_fleet_search")).toBe("?connectivity=OFFLINE");
  });

  it("an overview filter clears the search box too, and stays alone", async () => {
    render(<DevicesView />);
    await screen.findByText("P4-SYNTH00000A01");
    fireEvent.change(screen.getByLabelText("Search devices"), { target: { value: "bench" } });
    await waitFor(() => expect(listFleet).toHaveBeenLastCalledWith(expect.objectContaining({ q: "bench" })));
    fireEvent.click(screen.getByRole("button", { name: /Offline 1/ }));
    await waitFor(() =>
      expect(listFleet).toHaveBeenLastCalledWith({ sort: "attention", page_size: 25, page: 1, connectivity: "OFFLINE" }),
    );
    expect(screen.getByLabelText("Search devices")).toHaveValue("");
    // Past the search debounce: the old words never come back.
    await new Promise((r) => setTimeout(r, 450));
    expect(listFleet).toHaveBeenLastCalledWith({ sort: "attention", page_size: 25, page: 1, connectivity: "OFFLINE" });
  });

  it("moves to the last page when the list shrinks under the page being read", async () => {
    window.history.replaceState(null, "", "/admin/devices?page=3");
    listFleet.mockResolvedValueOnce(fleetPage([], { total: 30, page: 3 }));
    listFleet.mockResolvedValue(fleetPage([pairedBot, labUnit], { total: 30, page: 2 }));
    render(<DevicesView />);
    await waitFor(() => expect(listFleet).toHaveBeenLastCalledWith(expect.objectContaining({ page: 2 })));
    expect(await screen.findByText("P4-SYNTH00000A01")).toBeInTheDocument();
    expect(screen.queryByText("No devices yet.")).not.toBeInTheDocument();
  });

  it("offers pre-registering only while the fleet's writes go to the new backend", async () => {
    render(<DevicesView />);
    await screen.findByText("P4-SYNTH00000A01");
    expect(screen.queryByRole("button", { name: "Pre-register unit" })).not.toBeInTheDocument();
  });

  it("pre-registers a unit by its serial and shows it", async () => {
    writes.on = true;
    registerDevice.mockResolvedValue({ ...pairedBot, serial: "synthetic0000new1" });
    render(<DevicesView />);
    await screen.findByText("P4-SYNTH00000A01");
    fireEvent.click(screen.getByRole("button", { name: "Pre-register unit" }));
    fireEvent.change(screen.getByLabelText(/Serial/), { target: { value: " synthetic0000new1 " } });
    fireEvent.click(screen.getByRole("button", { name: "Pre-register" }));
    await waitFor(() => expect(registerDevice).toHaveBeenCalledWith({ serial: "synthetic0000new1" }));
    await waitFor(() =>
      expect(listFleet).toHaveBeenLastCalledWith(expect.objectContaining({ q: "synthetic0000new1", page: 1 })),
    );
    expect(screen.queryByRole("button", { name: "Pre-register" })).not.toBeInTheDocument();
  });

  it("keeps the dialog open with the server's reason when pre-registering fails", async () => {
    writes.on = true;
    registerDevice.mockRejectedValue(new Error("A unit with this serial already exists."));
    render(<DevicesView />);
    await screen.findByText("P4-SYNTH00000A01");
    fireEvent.click(screen.getByRole("button", { name: "Pre-register unit" }));
    fireEvent.change(screen.getByLabelText(/Serial/), { target: { value: "dup" } });
    fireEvent.click(screen.getByRole("button", { name: "Pre-register" }));
    expect(await screen.findByText("A unit with this serial already exists.")).toBeInTheDocument();
  });
});
