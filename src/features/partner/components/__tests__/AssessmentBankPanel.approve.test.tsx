import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { server } from "@/test/msw/server";
import { AssessmentBankPanel } from "../AssessmentBankPanel";

/** SYNTHETIC package: one publishable step, so the approval gate is decided by the backend's `review.all_covered` alone. */
function pkg(allCovered: boolean) {
  return {
    version: "v-synthetic",
    findings: [],
    questions: [],
    runs: [],
    actions: [],
    nodes: [
      {
        section_key: "s1",
        title: "SYNTHETIC step",
        concepts: [],
        quarantined: [],
        status: "ready_for_review",
        reviewable: 3,
        review_floor: 3,
        draft_ready: true,
        approved_ready: true,
        publishable: true,
      },
    ],
    review: {
      all_covered: allCovered,
      parts: [
        {
          section_key: "s1",
          title: "SYNTHETIC step",
          covered: allCovered,
          short: allCovered
            ? []
            : [
                {
                  concept_key: "c1",
                  obligation_key: "o1",
                  statement: "SYNTHETIC",
                },
              ],
          recommended_to_accept: [],
          concepts: [],
        },
      ],
    },
    summary: {
      nodes: 1,
      questions: 0,
      accepted: 0,
      needs_attention: 0,
      draft_ready_nodes: 1,
      capability_gap_nodes: 0,
      incomplete_nodes: 0,
      concepts: {},
      publishable_nodes: 1,
      open_issues: 0,
      authoring: null,
    },
  };
}

function serve(allCovered: boolean) {
  server.use(
    http.get("*/v1/sources/:id/bank", () => HttpResponse.json(pkg(allCovered))),
  );
  render(
    <AssessmentBankPanel
      sourceId="src-1"
      onApproved={vi.fn()}
      renderEditor={() => null}
    />,
  );
}

describe("AssessmentBankPanel approval", () => {
  it("keeps Approve disabled and names the part that is still short", async () => {
    serve(false);
    const approve = await screen.findByRole("button", {
      name: /approve and run the chapter/i,
    });
    expect((approve as HTMLButtonElement).disabled).toBe(true);
    expect(
      screen.getByRole("list", { name: "Parts still short" }),
    ).toHaveTextContent(
      "SYNTHETIC step: still short, 1 objective needs more accepted questions.",
    );
  });

  it("enables Approve once every part is covered", async () => {
    serve(true);
    const approve = await screen.findByRole("button", {
      name: /approve and run the chapter/i,
    });
    expect((approve as HTMLButtonElement).disabled).toBe(false);
    expect(
      screen.queryByRole("list", { name: "Parts still short" }),
    ).toBeNull();
  });
});
