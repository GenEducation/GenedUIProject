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

/** Outcome names, as `GET /learning-outcomes` gives them for the chapter's board, subject and grade. */
function names(list: { code: string; name: string }[] | "fail") {
  server.use(
    http.get("*/v1/sources/learning-outcomes", () =>
      list === "fail"
        ? HttpResponse.json({ message: "SYNTHETIC: down" }, { status: 500 })
        : HttpResponse.json(list.map((o) => ({ ...o, competency_code: "C", competency_name: "SYNTHETIC" }))),
    ),
  );
}

async function open() {
  render(<SubjectRegistry onUploadClick={vi.fn()} />);
  await screen.findByText("SYNTHETIC shapes");
  fireEvent.click(screen.getByRole("button", { name: "Check outcomes" }));
  const dialog = await screen.findByRole("dialog", { name: "Outcome check" });
  await within(dialog).findByText(/outcomes? taught here/);
  return dialog;
}

const confirmButton = (dialog: HTMLElement) =>
  within(dialog).getByRole("button", { name: /^Confirm and/ }) as HTMLButtonElement;

describe("SubjectRegistry: the outcome check", () => {
  beforeEach(() => names([{ code: SUGGESTED, name: "SYNTHETIC suggested outcome" }]));

  it("puts what needs an answer first, with names over codes, and folds what was found", async () => {
    const dialog = await open();
    const notFound = within(dialog).getByRole("region", { name: "Not found in these pages" });
    const found = within(dialog).getByText(/of your outcomes is taught in these pages/).closest("details")!;
    expect(found.open).toBe(false);
    expect(notFound.compareDocumentPosition(found) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    // The outcome's name is its title, the code small beneath; a suggestion reads by its name too.
    expect(within(notFound).getByText("SYNTHETIC missing outcome")).toBeInTheDocument();
    expect(within(notFound).getByText(MISSING)).toBeInTheDocument();
    expect(within(dialog).getByLabelText("Test it: add “SYNTHETIC suggested outcome”")).toBeInTheDocument();
    expect(within(dialog).queryByRole("radio", { checked: true })).toBeNull();
  });

  it("keeps the confirm off until every item is answered, and says what confirming will do", async () => {
    const dialog = await open();
    expect(confirmButton(dialog)).toBeDisabled();
    expect(within(dialog).getByText(/2 answers left:/).closest("p")).toHaveTextContent("1 outcome, 1 topic");

    fireEvent.click(within(dialog).getByLabelText("Remove from this chapter"));
    expect(confirmButton(dialog)).toBeDisabled();
    expect(within(dialog).getByText(/1 answer left:/)).toBeInTheDocument();

    // The common case in one click: every topic still open is taught without a test.
    fireEvent.click(within(dialog).getByRole("button", { name: "Keep all as taught, not tested" }));
    expect(within(dialog).getByText("All answered.")).toBeInTheDocument();
    // An outcome removed: GenEd re-reads the chapter.
    expect(confirmButton(dialog)).toHaveTextContent("Confirm and re-read the chapter");
    expect(confirmButton(dialog)).toBeEnabled();
    fireEvent.click(confirmButton(dialog));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(posted).toEqual({ remove: [MISSING], keep: [], add: [], supporting: ["s1:c9"], sections: [] });
    const saved = usePartnerStore.getState().subjects.find((s) => s.id === "synthetic-check");
    expect(saved?.state).toBe("queued");
  });

  it("goes straight on to writing questions when nothing changes", async () => {
    server.use(
      http.get("*/v1/sources/:id/outcome-check", () => HttpResponse.json({ ...CHECK, not_found: [] })),
    );
    const dialog = await open();
    fireEvent.click(within(dialog).getByLabelText("Teach it, don’t test it"));
    expect(confirmButton(dialog)).toHaveTextContent("Confirm and write questions");
    expect(within(dialog).getByText(/straight on to writing the questions/)).toBeInTheDocument();
    expect(confirmButton(dialog)).toBeEnabled();
  });

  it("removing and keeping are one choice; pages are asked only for keeping, and count once named", async () => {
    const dialog = await open();
    expect(within(dialog).queryByPlaceholderText("3, 5")).toBeNull();
    fireEvent.click(within(dialog).getByLabelText("Keep: it’s taught on pages…"));
    const pages = within(dialog).getByPlaceholderText("3, 5");
    expect((within(dialog).getByLabelText("Remove from this chapter") as HTMLInputElement).checked).toBe(false);
    fireEvent.click(within(dialog).getByLabelText("Teach it, don’t test it"));
    // Kept, but no page yet: still one answer left.
    expect(within(dialog).getByText(/1 answer left:/).closest("p")).toHaveTextContent("1 outcome");
    fireEvent.change(pages, { target: { value: "3, 5" } });
    fireEvent.click(confirmButton(dialog));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(posted).toMatchObject({ remove: [], keep: [{ lo_code: MISSING, pages: [3, 5] }], supporting: ["s1:c9"] });
  });

  it("unticks a choice clicked again, or with Clear, and an earlier choice can be changed", async () => {
    server.use(
      http.get("*/v1/sources/:id/outcome-check", () =>
        HttpResponse.json({
          ...CHECK,
          not_found: [],
          also_taught: [
            { key: "s1:lone", title: "SYNTHETIC lone", section_key: "s1", suggested_lo_code: null, supporting: false },
            { key: "s1:before", title: "SYNTHETIC before", section_key: "s1", suggested_lo_code: SUGGESTED, supporting: true },
          ],
        }),
      ),
    );
    const dialog = await open();
    const lone = within(within(dialog).getByRole("listitem", { name: "SYNTHETIC lone" })).getByLabelText(
      "Teach it, don’t test it",
    ) as HTMLInputElement;
    fireEvent.click(lone);
    expect(lone.checked).toBe(true);
    fireEvent.click(lone);
    expect(lone.checked).toBe(false);
    fireEvent.click(lone);
    fireEvent.click(within(within(dialog).getByRole("listitem", { name: "SYNTHETIC lone" })).getByRole("button", { name: "Clear" }));
    expect(lone.checked).toBe(false);

    const before = within(dialog).getByRole("listitem", { name: "SYNTHETIC before" });
    const keptBefore = within(before).getByLabelText("Teach it, don’t test it") as HTMLInputElement;
    expect(keptBefore.checked).toBe(true);
    fireEvent.click(within(before).getByLabelText("Test it: add “SYNTHETIC suggested outcome”"));
    expect(keptBefore.checked).toBe(false);
    fireEvent.click(lone);
    fireEvent.click(confirmButton(dialog));
    await waitFor(() => expect(posted).toMatchObject({ add: [SUGGESTED], supporting: ["s1:lone"] }));
  });

  it("a section kept as background reading settles the topics in it", async () => {
    server.use(
      http.get("*/v1/sources/:id/outcome-check", () =>
        HttpResponse.json({
          ...CHECK,
          not_found: [],
          also_taught: [
            { key: "s2:a", title: "SYNTHETIC family", section_key: "s2", suggested_lo_code: null, supporting: false },
            { key: "s2:b", title: "SYNTHETIC cousins", section_key: "s2", suggested_lo_code: null, supporting: false },
          ],
          supporting_sections: [{ section_key: "s2", title: "SYNTHETIC relations", concept_keys: ["s2:a", "s2:b"], choice: null }],
        }),
      ),
    );
    const dialog = await open();
    const section = within(dialog).getByRole("listitem", { name: "SYNTHETIC relations" });
    // The section's topics sit inside its card, not in a second list.
    expect(within(section).getByText("SYNTHETIC family")).toBeInTheDocument();
    fireEvent.click(within(section).getByLabelText("Teach it as background reading"));
    expect(within(dialog).getByText("All answered.")).toBeInTheDocument();
    fireEvent.click(confirmButton(dialog));
    await waitFor(() =>
      expect(posted).toMatchObject({
        supporting: ["s2:a", "s2:b"],
        sections: [{ section_key: "s2", choice: "supporting_reading" }],
      }),
    );
  });

  it("won't remove the chapter's last outcome", async () => {
    server.use(
      http.get("*/v1/sources/:id/outcome-check", () =>
        HttpResponse.json({
          ...CHECK,
          found: [],
          also_taught: [],
          not_found: [
            { lo_code: MISSING, name: "SYNTHETIC missing outcome", reason: "SYNTHETIC", kept_pages: [], still_not_found: false },
            { lo_code: TAUGHT, name: "SYNTHETIC taught outcome", reason: "SYNTHETIC", kept_pages: [], still_not_found: false },
          ],
        }),
      ),
    );
    const dialog = await open();
    fireEvent.click(within(dialog).getByRole("button", { name: "Remove all not found" }));
    expect(within(dialog).getByText(/A chapter keeps at least one learning outcome/)).toBeInTheDocument();
    expect(confirmButton(dialog)).toBeDisabled();
  });

  it("shows the code when the outcome names can't be read", async () => {
    names("fail");
    const dialog = await open();
    expect(within(dialog).getByLabelText(`Test it: add “${SUGGESTED}”`)).toBeInTheDocument();
  });

  it("reads page lists", () => {
    expect(parsePages("5, 3 3,x,0")).toEqual([3, 5]);
  });
});
