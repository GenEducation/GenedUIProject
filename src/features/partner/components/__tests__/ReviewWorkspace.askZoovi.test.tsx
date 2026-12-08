import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen, fireEvent, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { server } from "@/test/msw/server";
import type { BankPackage } from "@/features/partner/types/sources";

vi.mock("framer-motion", async () =>
  (await import("../visuals/__tests__/framerPassthrough")).framerPassthrough(),
);

import { ReviewWorkspace } from "../review/ReviewWorkspace";

/** SYNTHETIC: one step with nothing to decide and two goals still short of questions. */
let bank: BankPackage;
let refills: { section_key: string; hints: string[] }[];

const goal = (key: string, statement: string) => ({
  kind: "add_question" as const, concept_key: "s1:c", concept: "SYNTHETIC concept", obligation_key: key, detail: statement, needed: 3,
}); // prettier-ignore

beforeEach(() => {
  refills = [];
  bank = {
    version: "v1", findings: [], runs: [], questions: [],
    nodes: [{ section_key: "s1", title: "SYNTHETIC step", quarantined: [], status: "incomplete", reviewable: 0, review_floor: 3,
              draft_ready: false, approved_ready: false, publishable: false,
              concepts: [{ concept_key: "s1:c", title: "SYNTHETIC concept", status: "planned", why: null, understanding: null,
                           misconceptions: [], open_slots: [],
                           obligations: [{ key: "o1", statement: "SYNTHETIC goal one", production: false, draft_families: 0,
                                           approved_families: 0, draft_covered: false, approved_covered: false }] }] }],
    actions: [{ section_key: "s1", title: "SYNTHETIC step", actions: [goal("o1", "SYNTHETIC goal one"), goal("o2", "SYNTHETIC goal two")] }],
    summary: { nodes: 1, questions: 0, accepted: 0, needs_attention: 0, draft_ready_nodes: 0, capability_gap_nodes: 0, incomplete_nodes: 1,
               concepts: {}, publishable_nodes: 0, open_issues: 0, authoring: null },
  } as unknown as BankPackage; // prettier-ignore
  server.use(
    http.get("*/v1/sources/:id/bank", () => HttpResponse.json(bank)),
    http.get("*/v1/sources/:id/authoring", () =>
      HttpResponse.json({ sections: [], concepts: [], removed: [], printed: [], authored: { answers: {}, added: [] }, authored_at: null }),
    ),
    http.post("*/v1/sources/:id/bank/refill", async ({ request }) => {
      const body = (await request.json()) as { section_key: string; hints: string[] };
      refills.push(body);
      bank = { ...bank, runs: [{ run_id: "r1", scope: "node", section_key: "s1", state: "running", spent_usd: 0, detail: null, nodes: [],
                                 created_at: new Date().toISOString() }] } as BankPackage; // prettier-ignore
      return HttpResponse.json(bank);
    }),
  );
});

function open() {
  render(
    <ReviewWorkspace sourceId="src-1" title="SYNTHETIC chapter" onClose={vi.fn()} onSaved={vi.fn()} onRerun={vi.fn(async () => {})} />,
  );
}

describe("Still missing — asking Zoovi", () => {
  it("asks for every missing question in one click, then says Zoovi is writing for each goal", async () => {
    open();
    fireEvent.click(await screen.findByRole("button", { name: "Ask Zoovi for all 6" }));
    await waitFor(() => expect(refills).toEqual([{ section_key: "s1", hints: [] }]));

    const missing = await screen.findByRole("region", { name: "Still missing" });
    expect(await within(missing).findAllByText("Zoovi is writing for this")).toHaveLength(2);
    expect(within(missing).queryByRole("button", { name: /Ask Zoovi/ })).toBeNull();
  });

  it("takes a hint in one tap, with the partner's own words added", async () => {
    open();
    fireEvent.click(await screen.findByRole("button", { name: "Add a hint" }));
    fireEvent.click(screen.getByRole("button", { name: "Use everyday examples" }));
    fireEvent.change(screen.getByLabelText("Your own hint for Zoovi (optional)"), { target: { value: "SYNTHETIC cricket" } });
    fireEvent.click(screen.getByRole("button", { name: "Ask with this hint" }));
    await waitFor(() =>
      expect(refills).toEqual([{ section_key: "s1", hints: ["Use everyday examples", "SYNTHETIC cricket"] }]),
    );
  });

  it("asks for one goal from its own line, and only that goal says Zoovi is writing", async () => {
    open();
    const missing = await screen.findByRole("region", { name: "Still missing" });
    const line = (text: string) => within(missing).getByText(text).closest("li")!;
    await within(missing).findByText("SYNTHETIC goal two");
    fireEvent.click(within(line("SYNTHETIC goal two")).getByRole("button", { name: "Ask Zoovi" }));
    await waitFor(() =>
      expect(refills).toEqual([{ section_key: "s1", hints: ["Write questions only for this goal: SYNTHETIC goal two"] }]),
    );

    await waitFor(() => expect(within(line("SYNTHETIC goal two")).getByText("Zoovi is writing for this")).toBeTruthy());
    // The other goal still says what it needs; asking for it waits until Zoovi is done.
    const other = line("SYNTHETIC goal one");
    expect(within(other).queryByText("Zoovi is writing for this")).toBeNull();
    expect(within(other).getByText("Needs 3 more questions")).toBeTruthy();
    expect((within(other).getByRole("button", { name: "Ask Zoovi" }) as HTMLButtonElement).disabled).toBe(true);
    expect(within(missing).getByRole("status").textContent).toMatch(/for the goal you picked/);
  });
});
