import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, within, fireEvent } from "@testing-library/react";

import { FleetTable, unitName, unitOwner } from "../FleetTable";
import type { FleetQuery } from "../../devices/types";
import {
  fleetPage,
  fleetStats,
  labUnit,
  neverReported,
  pairedBot,
  unpairedBot,
} from "@/test/fixtures/deviceFleet";

vi.mock("../ui/useMediaQuery", () => ({ useMediaQuery: () => true }));

const onQuery = vi.fn();
const onOpen = vi.fn();

function renderTable(query: FleetQuery = { page: 1, page_size: 25 }, items = [pairedBot, unpairedBot, labUnit, neverReported]) {
  return render(
    <FleetTable
      page={fleetPage(items, { total: items.length })}
      loading={false}
      query={query}
      stats={fleetStats}
      onQuery={onQuery}
      onOpen={onOpen}
    />,
  );
}

const rowOf = (text: string) => screen.getByText(text).closest("tr")!;

beforeEach(() => {
  onQuery.mockReset();
  onOpen.mockReset();
});

describe("FleetTable", () => {
  it("names a paired bot by its id and shows whose it is", () => {
    renderTable();
    const tr = rowOf("P4-SYNTH00000A01");
    expect(within(tr).getByText("Synthetic Child")).toBeInTheDocument();
    expect(within(tr).getByText("Personal bot")).toBeInTheDocument();
    expect(within(tr).getByText("Online")).toBeInTheDocument();
    expect(within(tr).getByText("via its own reports")).toBeInTheDocument();
    expect(within(tr).getByText("FAIL")).toBeInTheDocument();
    expect(within(tr).getByText("A check failed")).toBeInTheDocument();
  });

  it("shows the last update as the firmware wrote it, and a version waiting for restart", () => {
    renderTable();
    expect(within(rowOf("P4-SYNTH00000A01")).getByText("0.6.1+synth02 rolled back")).toBeInTheDocument();
    expect(within(rowOf("P4-SYNTH00000A02")).getByText("0.6.2+synth03 waits for restart")).toBeInTheDocument();
  });

  it("shows an unpaired bot as not paired, with the clash as its attention reason", () => {
    renderTable();
    const tr = rowOf("P4-SYNTH00000A02");
    expect(within(tr).getByText("Not paired")).toBeInTheDocument();
    expect(within(tr).getByText("Two boards claimed this unit")).toBeInTheDocument();
  });

  it("shows a lab unit by its desk and school", () => {
    renderTable();
    const tr = rowOf("Desk 4");
    expect(within(tr).getByText("Synthetic School Lab")).toBeInTheDocument();
    expect(within(tr).getByText("Offline")).toBeInTheDocument();
  });

  it("shows a unit that never reported as such", () => {
    renderTable();
    expect(within(rowOf("Bench spare")).getByText("Never reported")).toBeInTheDocument();
  });

  it("links each unit to its detail page by its encoded key", () => {
    renderTable();
    expect(screen.getByRole("link", { name: "Desk 4" })).toHaveAttribute(
      "href",
      "/admin/devices/lab%3A44444444-4444-4444-8444-444444444444",
    );
    fireEvent.click(rowOf("Bench spare"));
    expect(onOpen).toHaveBeenCalledWith(neverReported);
  });

  it("asks the server for a mode when a tab is picked", () => {
    renderTable();
    fireEvent.click(screen.getByRole("tab", { name: /Personal bots/ }));
    expect(onQuery).toHaveBeenCalledWith({ mode: "PERSONAL" });
  });

  it("toggles the needs-attention filter", () => {
    renderTable();
    fireEvent.click(screen.getByRole("button", { name: "Needs attention" }));
    expect(onQuery).toHaveBeenCalledWith({ needs_attention: true });
  });

  it("sends the search once typing stops", async () => {
    vi.useFakeTimers();
    try {
      renderTable();
      fireEvent.change(screen.getByLabelText("Search devices"), { target: { value: " P4-SYNTH00000A02 " } });
      expect(onQuery).not.toHaveBeenCalled();
      vi.advanceTimersByTime(400);
      expect(onQuery).toHaveBeenCalledWith({ q: "P4-SYNTH00000A02" });
    } finally {
      vi.useRealTimers();
    }
  });

  it("pages on the server", () => {
    render(
      <FleetTable
        page={fleetPage([pairedBot], { total: 60, page: 2 })}
        loading={false}
        query={{ page: 2, page_size: 25 }}
        stats={fleetStats}
        onQuery={onQuery}
        onOpen={onOpen}
      />,
    );
    expect(screen.getByText("2 / 3")).toBeInTheDocument();
    expect(screen.getByText(/26–26 of 60/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Next page" }));
    expect(onQuery).toHaveBeenCalledWith({ page: 3 });
  });

  it("has no tab for a mode the fleet has no units in", () => {
    render(
      <FleetTable
        page={fleetPage([pairedBot])}
        loading={false}
        query={{ page: 1, page_size: 25 }}
        stats={{ ...fleetStats, total: 1, by_mode: { PERSONAL: 1 } }}
        onQuery={onQuery}
        onOpen={onOpen}
      />,
    );
    const tabs = screen.getAllByRole("tab").map((tab) => tab.textContent);
    expect(tabs).toEqual(["All1", "Personal bots1"]);
  });

  it("offers to clear when filters leave nothing", () => {
    renderTable({ page: 1, page_size: 25, connectivity: "OFFLINE", firmware: "NONE" }, []);
    expect(screen.getByText("No devices match.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Clear search and filters" }));
    expect(onQuery).toHaveBeenCalledWith(expect.objectContaining({ connectivity: undefined, firmware: undefined }));
  });

  it("does not break on a row with only a key", () => {
    renderTable({ page: 1 }, [{ key: "bare" } as never]);
    expect(screen.getByRole("link", { name: "bare" })).toBeInTheDocument();
  });
});

describe("unitName / unitOwner", () => {
  it("prefers a label, then a lab desk, then the reported id, then the key", () => {
    expect(unitName(neverReported)).toEqual({ primary: "Bench spare", id: "synthetic0000aa03" });
    expect(unitName(labUnit).primary).toBe("Desk 4");
    expect(unitName(pairedBot)).toEqual({ primary: "P4-SYNTH00000A01", id: null });
  });

  it("says a personal bot's student is unnamed rather than guessing", () => {
    expect(unitOwner({ ...pairedBot, student_name: null })).toMatch(/name not on file/);
  });

  it("marks a revoked unit in words, at full contrast", () => {
    renderTable({ page: 1, page_size: 25, include_revoked: true }, [{ ...pairedBot, tenancy: "REVOKED" }]);
    const tr = rowOf("P4-SYNTH00000A01");
    expect(within(tr).getByText("Revoked")).toBeInTheDocument();
    expect(tr.className).not.toMatch(/opacity/);
  });

  it("opens a row in a new tab on a modifier or middle click, here on a plain click", () => {
    const open = vi.spyOn(window, "open").mockImplementation(() => null);
    renderTable();
    const tr = rowOf("P4-SYNTH00000A01");
    fireEvent.click(tr, { metaKey: true });
    fireEvent(tr, new MouseEvent("auxclick", { bubbles: true, button: 1 }));
    expect(open).toHaveBeenCalledTimes(2);
    expect(open.mock.calls[0][0]).toMatch(/^\/admin\/devices\//);
    expect(onOpen).not.toHaveBeenCalled();
    fireEvent.click(tr);
    expect(onOpen).toHaveBeenCalledTimes(1);
    open.mockRestore();
  });

  it("shows that a changed filter is loading while the old rows stay up", () => {
    render(
      <FleetTable
        page={fleetPage([pairedBot])}
        loading={false}
        pending
        query={{ page: 1, page_size: 25 }}
        stats={fleetStats}
        onQuery={onQuery}
        onOpen={onOpen}
      />,
    );
    expect(screen.getByRole("progressbar", { name: /Loading the filtered list/ })).toBeInTheDocument();
    expect(screen.getByText("P4-SYNTH00000A01")).toBeInTheDocument();
  });
});
