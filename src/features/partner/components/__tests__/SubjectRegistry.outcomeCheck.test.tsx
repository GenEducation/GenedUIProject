import { describe, it, expect, beforeEach, vi } from "vitest";
import {
  render,
  screen,
  fireEvent,
  waitFor,
  within,
} from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { server } from "@/test/msw/server";
import { makeSource, sourcesFixture } from "@/test/msw/handlers/sources";
import { visualsFixture } from "@/test/msw/handlers/visuals";
import { usePartnerStore } from "@/features/partner/store/usePartnerStore";
import { parsePages } from "../OutcomeCheckModal";

vi.mock("framer-motion", async () =>
  (await import("../visuals/__tests__/framerPassthrough")).framerPassthrough(),
);
vi.mock("../IngestedPdfViewer", () => ({ IngestedPdfViewer: () => null }));

import { SubjectRegistry } from "../SubjectRegistry";

const TAUGHT = "G6-MATH-LO1.2.1";
const MISSING = "G6-MATH-LO1.1.1";
const SUGGESTED = "G6-MATH-LO1.3.1";

const waiting = makeSource({
  source_id: "synthetic-check",
  state: "invalid",
  subject: "Mathematics",
  grade: 6,
  lo_codes: [MISSING, TAUGHT],
  chapter: {
    ordinal: 6,
    title: "SYNTHETIC shapes",
    first_pdf_page: 1,
    last_pdf_page: 9,
  },
  outcome: {
    next_step: "outcome_check",
    findings: [],
    can_run_again: false,
    run_again_blocked: null,
  },
});

const CHECK = {
  pending: true,
  found: [
    {
      lo_code: TAUGHT,
      name: "SYNTHETIC taught outcome",
      page: 4,
      quote: "SYNTHETIC quote about shapes",
      concept: "SYNTHETIC concept",
    },
  ],
  not_found: [
    {
      lo_code: MISSING,
      name: "SYNTHETIC missing outcome",
      reason: "SYNTHETIC: no concept serves it",
      kept_pages: [],
      still_not_found: false,
    },
  ],
  also_taught: [
    {
      key: "s1:c9",
      title: "SYNTHETIC factors",
      section_key: "s1",
      suggested_lo_code: SUGGESTED,
      supporting: false,
    },
  ],
  supporting_sections: [],
};

let posted: unknown = null;

beforeEach(() => {
  posted = null;
  server.use(
    http.get("*/v1/sources/:id/outcome-check", () => HttpResponse.json(CHECK)),
    http.post("*/v1/sources/:id/outcome-check", async ({ request }) => {
      posted = await request.json();
      return HttpResponse.json({
        ...waiting,
        state: "queued",
        lo_codes: [TAUGHT, SUGGESTED],
        outcome: {
          next_step: "wait",
          findings: [],
          can_run_again: false,
          run_again_blocked: null,
        },
      });
    }),
  );
  visualsFixture.reset();
  sourcesFixture.reset(() => [waiting]);
  usePartnerStore.setState({
    subjects: [],
    subjectFilters: {},
    subjectPagination: { total_count: 0, limit: 20, offset: 0 },
  });
});

async function open() {
  render(<SubjectRegistry onUploadClick={vi.fn()} />);
  await screen.findByText("SYNTHETIC shapes");
  fireEvent.click(screen.getByRole("button", { name: "Check outcomes" }));
  const dialog = screen.getByRole("dialog", { name: "Outcome check" });
  await within(dialog).findByText("Found in these pages");
  return dialog;
}

describe("SubjectRegistry: the outcome check", () => {
  it("shows found outcomes with page and quote, nothing pre-ticked", async () => {
    const dialog = await open();
    expect(within(dialog).getByText(/Page 4/)).toBeInTheDocument();
    expect(
      (within(dialog).getAllByRole("checkbox") as HTMLInputElement[]).some(
        (b) => b.checked,
      ),
    ).toBe(false);
    expect(
      within(dialog).getByRole("button", {
        name: "Review decisions",
      }),
    ).toBeDisabled();
  });

  it("select all suggested, add the suggested outcome, then confirm continues by itself", async () => {
    const dialog = await open();
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Select all not-found outcomes for removal" }),
    );
    expect(
      (within(dialog).getByLabelText(`Remove ${MISSING}`) as HTMLInputElement)
        .checked,
    ).toBe(true);
    fireEvent.click(
      within(dialog).getByLabelText(`Add suggested outcome ${SUGGESTED}`),
    );
    fireEvent.click(
      within(dialog).getByRole("button", {
        name: "Review decisions",
      }),
    );
    expect(within(dialog).getByText(/Review your decisions/)).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole("button", { name: "Confirm decisions and continue" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(posted).toMatchObject({
      remove: [MISSING],
      add: [SUGGESTED],
      keep: [],
      supporting: [],
    });
    const saved = usePartnerStore
      .getState()
      .subjects.find((s) => s.id === "synthetic-check");
    expect(saved?.state).toBe("queued");
    expect(screen.queryByRole("button", { name: /run again/i })).toBeNull();
  });

  it("keeps an outcome with the pages the partner names", async () => {
    const dialog = await open();
    fireEvent.change(
      within(dialog).getByLabelText(`Keep ${MISSING} on pages`),
      {
        target: { value: "3, 5" },
      },
    );
    fireEvent.click(
      within(dialog).getByRole("button", {
        name: "Review decisions",
      }),
    );
    fireEvent.click(within(dialog).getByRole("button", { name: "Save decisions" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(posted).toMatchObject({
      remove: [],
      keep: [{ lo_code: MISSING, pages: [3, 5] }],
    });
  });

  it("reads page lists", () => {
    expect(parsePages("5, 3 3,x,0")).toEqual([3, 5]);
  });

  it("rejects malformed pages instead of silently discarding input", async () => {
    const dialog = await open();
    fireEvent.change(within(dialog).getByLabelText(`Keep ${MISSING} on pages`), {
      target: { value: "3, five" },
    });
    expect(within(dialog).getByRole("alert")).toHaveTextContent("positive PDF page numbers");
    expect(within(dialog).getByRole("button", { name: "Review decisions" })).toBeDisabled();
  });

  it("keeps the dialog open after a partial save and explains what remains", async () => {
    server.use(http.post("*/v1/sources/:id/outcome-check", () => HttpResponse.json(waiting)));
    const dialog = await open();
    fireEvent.click(within(dialog).getByLabelText("Keep as supporting (not assessed as an outcome)"));
    fireEvent.click(within(dialog).getByRole("button", { name: "Review decisions" }));
    fireEvent.click(within(dialog).getByRole("button", { name: "Save decisions" }));
    await waitFor(() => expect(within(dialog).getByRole("status")).toHaveTextContent("Decisions saved"));
    expect(screen.getByRole("dialog", { name: "Outcome check" })).toBeInTheDocument();
  });
});
