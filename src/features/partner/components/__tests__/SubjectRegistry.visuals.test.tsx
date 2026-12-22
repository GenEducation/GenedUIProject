import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import {
  render,
  screen,
  fireEvent,
  within,
  waitFor,
  act,
} from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { server } from "@/test/msw/server";
import { visualsFixture, SYNTHETIC_SOURCE } from "@/test/msw/handlers/visuals";
import { makeSource, sourcesFixture } from "@/test/msw/handlers/sources";
import { SYNTHETIC_REPORT } from "@/test/syntheticReport";
import { usePartnerStore } from "@/features/partner/store/usePartnerStore";

vi.mock("framer-motion", async () =>
  (await import("../visuals/__tests__/framerPassthrough")).framerPassthrough(),
);
// The PDF viewer renders pdf.js; the store's openIngestedPdf is what these tests care about.
vi.mock("../IngestedPdfViewer", () => ({ IngestedPdfViewer: () => null }));

import { SubjectRegistry } from "../SubjectRegistry";
import {
  WORKING_POLL_MS as LIST_POLL_MS,
  GENED_PROBLEM_COPY,
} from "../../utils/partnerLifecycle";

const BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:0/test-api";

let listCalls = 0;
const realOpenIngestedPdf = usePartnerStore.getState().openIngestedPdf;

beforeEach(() => {
  visualsFixture.reset();
  sourcesFixture.reset(() => [
    makeSource({
      source_id: SYNTHETIC_SOURCE,
      state: "ready",
      chapter: {
        ordinal: 1,
        title: "SYNTHETIC with visuals",
        first_pdf_page: 1,
        last_pdf_page: 3,
      },
    }),
    makeSource({
      state: "registered",
      chapter: {
        ordinal: 2,
        title: "SYNTHETIC not started",
        first_pdf_page: 1,
        last_pdf_page: 3,
      },
    }),
    makeSource({
      state: "failed",
      detail: "SYNTHETIC: the PDF could not be read",
      chapter: {
        ordinal: 3,
        title: "SYNTHETIC failed",
        first_pdf_page: 1,
        last_pdf_page: 3,
      },
    }),
    makeSource({
      state: "queued",
      chapter: {
        ordinal: 4,
        title: "SYNTHETIC queued",
        first_pdf_page: 1,
        last_pdf_page: 3,
      },
    }),
  ]);
  usePartnerStore.setState({
    subjects: [],
    subjectFilters: {},
    subjectPagination: { total_count: 0, limit: 20, offset: 0 },
    openIngestedPdf: realOpenIngestedPdf,
  });
  listCalls = 0;
  server.events.on("request:start", ({ request }) => {
    const url = new URL(request.url);
    if (request.method === "GET" && url.pathname.endsWith("/v1/sources"))
      listCalls += 1;
  });
});

afterEach(() => {
  server.events.removeAllListeners();
  vi.useRealTimers();
});

const rowFor = (title: string) =>
  screen.getByText(title).closest(".group") as HTMLElement;
/** Opens the row's ⋯ menu and gives back the menu (the newest one, when several rows' menus were opened). */
async function openMenu(row: HTMLElement) {
  fireEvent.click(within(row).getByRole("button", { name: "More options" }));
  await screen.findAllByRole("menu");
  return screen.getAllByRole("menu").at(-1)!;
}
/** The row's Delete, which lives in its ⋯ menu. */
async function deleteItem(row: HTMLElement) {
  return within(await openMenu(row)).getByRole("menuitem", { name: "Delete chapter" });
}
const renderRegistry = async () => {
  render(<SubjectRegistry onUploadClick={vi.fn()} />);
  await screen.findByText("SYNTHETIC with visuals");
};

describe("SubjectRegistry — chapter sources", () => {
  it("lists the partner's sources by what the partner can do, with no run-again anywhere", async () => {
    await renderRegistry();

    const ready = rowFor("SYNTHETIC with visuals");
    expect(within(ready).getByText("Ready to publish")).toBeInTheDocument();
    expect(
      within(ready).getByRole("button", { name: "Publish" }),
    ).toBeInTheDocument();
    expect(
      (await deleteItem(ready)),
    ).toBeInTheDocument();

    // A never-started source is the one place "Start" appears.
    const fresh = rowFor("SYNTHETIC not started");
    expect(within(fresh).getByText(/Needs you/)).toBeInTheDocument();
    expect(
      within(fresh).getByRole("button", { name: "Start" }),
    ).toBeInTheDocument();

    // A run that failed on GenEd's side: the plain message, never the raw state, and nothing to press.
    const failed = rowFor("SYNTHETIC failed");
    expect(within(failed).getByText("Taking longer than expected")).toBeInTheDocument();
    expect(within(failed).getByText(GENED_PROBLEM_COPY)).toBeInTheDocument();
    expect(within(failed).queryByText(/^(failed|invalid)$/i)).toBeNull();
    expect(
      within(failed).queryByRole("button", { name: /run again|run ingestion again|start again|retry|re-run|rerun|try again/i }),
    ).toBeNull();

    const queued = rowFor("SYNTHETIC queued");
    expect(within(queued).getByText(/Working/)).toBeInTheDocument();
    expect(
      within(queued).getByRole("button", { name: "Stop" }),
    ).toBeInTheDocument();
    expect(
      (await deleteItem(queued)),
    ).toBeEnabled();

    expect(
      screen.queryByRole("button", {
        name: /run again|run ingestion again|start again|retry|re-run|rerun|try again/i,
      }),
    ).toBeNull();
  });

  it("offers delete on every non-live chapter, asks first, and removes the chapter once the server agrees", async () => {
    let deletes = 0;
    server.events.on("request:start", ({ request }) => {
      if (request.method === "DELETE") deletes += 1;
    });
    await renderRegistry();
    for (const title of [
      "SYNTHETIC with visuals",
      "SYNTHETIC not started",
      "SYNTHETIC failed",
      "SYNTHETIC queued",
    ]) {
      expect(
        (await deleteItem(rowFor(title))),
      ).toBeEnabled();
    }

    fireEvent.click(
      (await deleteItem(rowFor("SYNTHETIC failed"))),
    );
    expect(await screen.findByText("Delete this chapter?")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Keep It" }));
    await waitFor(() =>
      expect(screen.queryByText("Delete this chapter?")).toBeNull(),
    );
    expect(deletes).toBe(0);

    fireEvent.click(
      (await deleteItem(rowFor("SYNTHETIC failed"))),
    );
    fireEvent.click(
      await screen.findByRole("button", { name: "Delete Permanently" }),
    );
    await waitFor(() =>
      expect(screen.queryByText("SYNTHETIC failed")).toBeNull(),
    );
    expect(deletes).toBe(1);
    expect(screen.getByText("SYNTHETIC with visuals")).toBeInTheDocument();
  });

  it("deletes a working chapter too (the server cancels its run first)", async () => {
    await renderRegistry();
    fireEvent.click(
      (await deleteItem(rowFor("SYNTHETIC queued"))),
    );
    fireEvent.click(
      await screen.findByRole("button", { name: "Delete Permanently" }),
    );
    await waitFor(() => expect(screen.queryByText("SYNTHETIC queued")).toBeNull());
  });

  it("deletes a ready chapter (waiting for review), which the server now allows", async () => {
    await renderRegistry();
    fireEvent.click(
      (await deleteItem(rowFor("SYNTHETIC with visuals"))),
    );
    fireEvent.click(
      await screen.findByRole("button", { name: "Delete Permanently" }),
    );
    await waitFor(() =>
      expect(screen.queryByText("SYNTHETIC with visuals")).toBeNull(),
    );
  });

  it("disables delete on a live chapter, with the reason", async () => {
    sourcesFixture.set(
      makeSource({
        state: "ready",
        release: {
          batch_id: "b-1",
          state: "published",
          staged_at: "2026-10-01T00:00:00Z",
          published_at: "2026-10-02T00:00:00Z",
        },
        chapter: {
          ordinal: 5,
          title: "SYNTHETIC published",
          first_pdf_page: 1,
          last_pdf_page: 3,
        },
      }),
    );
    await renderRegistry();
    const row = await waitFor(() => rowFor("SYNTHETIC published"));
    const del = await deleteItem(row);
    expect(del).toBeDisabled();
    expect(del).toHaveAccessibleDescription(
      "Live chapters can't be deleted: students are learning from them.",
    );
  });

  it("shows the server's reason in the confirm when it refuses a delete, and keeps the chapter", async () => {
    // An older run's release was published: the list can't see it, so the server's 409 is what explains it.
    server.use(
      http.delete(`${BASE}/v1/sources/:id`, () =>
        HttpResponse.json(
          {
            message:
              "A published chapter cannot be deleted: learners study it.",
          },
          { status: 409 },
        ),
      ),
    );
    await renderRegistry();
    fireEvent.click(
      (await deleteItem(rowFor("SYNTHETIC with visuals"))),
    );
    fireEvent.click(
      await screen.findByRole("button", { name: "Delete Permanently" }),
    );
    expect(
      await screen.findByText(
        "A published chapter cannot be deleted: learners study it.",
      ),
    ).toBeInTheDocument();
    expect(screen.getByText("Delete this chapter?")).toBeInTheDocument();
    expect(rowFor("SYNTHETIC with visuals")).toBeInTheDocument();
  });

  it("explains a refused action instead of failing silently", async () => {
    server.use(
      http.post(`${BASE}/v1/sources/:id/ingestions`, () =>
        HttpResponse.json(
          { message: "SYNTHETIC: this chapter is already running." },
          { status: 409 },
        ),
      ),
    );
    await renderRegistry();
    fireEvent.click(
      within(rowFor("SYNTHETIC not started")).getByRole("button", {
        name: "Start",
      }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "SYNTHETIC: this chapter is already running.",
    );
  });

  it("says so plainly when a delete finds the chapter already gone (404)", async () => {
    server.use(
      http.delete(`${BASE}/v1/sources/:id`, () =>
        HttpResponse.json({ message: "not found" }, { status: 404 }),
      ),
    );
    await renderRegistry();
    fireEvent.click(
      (await deleteItem(rowFor("SYNTHETIC not started"))),
    );
    fireEvent.click(
      await screen.findByRole("button", { name: "Delete Permanently" }),
    );
    expect(
      await screen.findByText("This chapter is already gone."),
    ).toBeInTheDocument();
  });

  it("stops a working chapter with POST /stop, and explains a 409", async () => {
    await renderRegistry();
    fireEvent.click(
      within(rowFor("SYNTHETIC queued")).getByRole("button", { name: "Stop" }),
    );
    await waitFor(() =>
      expect(
        within(rowFor("SYNTHETIC queued")).queryByRole("button", {
          name: "Stop",
        }),
      ).toBeNull(),
    );
    expect(
      within(rowFor("SYNTHETIC queued")).getByRole("button", { name: "Continue" }),
    ).toBeInTheDocument();

    sourcesFixture.set({
      ...sourcesFixture.get(SYNTHETIC_SOURCE)!,
      state: "running",
    });
    server.use(
      http.post(`${BASE}/v1/sources/:id/stop`, () =>
        HttpResponse.json({ message: "x" }, { status: 409 }),
      ),
    );
    await act(() => usePartnerStore.getState().fetchSubjects());
    fireEvent.click(
      within(rowFor("SYNTHETIC with visuals")).getByRole("button", {
        name: "Stop",
      }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "This chapter has already moved on.",
    );
  });

  it("keeps polling while a chapter is working, and slows to a GenEd-problem pace when none is", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    await renderRegistry();
    const before = listCalls;
    await act(() => vi.advanceTimersByTimeAsync(LIST_POLL_MS));
    await waitFor(() => expect(listCalls).toBe(before + 1));

    const queuedId = usePartnerStore
      .getState()
      .subjects.find((x) => x.title === "SYNTHETIC queued")!.id;
    sourcesFixture.setState(queuedId, "ready");
    await act(() => vi.advanceTimersByTimeAsync(LIST_POLL_MS));
    await waitFor(() =>
      expect(
        within(rowFor("SYNTHETIC queued")).getByText("Ready to publish"),
      ).toBeInTheDocument(),
    );
    const settled = listCalls;
    await act(() => vi.advanceTimersByTimeAsync(LIST_POLL_MS * 2));
    expect(listCalls).toBe(settled);
  });

  it("shows a processing chapter's phase, stage and percent from the backend's progress", async () => {
    const running = makeSource({
      state: "running",
      chapter: {
        ordinal: 5,
        title: "SYNTHETIC running",
        first_pdf_page: 1,
        last_pdf_page: 36,
      },
      progress: {
        stage: "read_pages",
        step: 2,
        steps: 9,
        done: 12,
        total: 36,
        percent: 42.7,
        updated_at: "2026-10-13T10:00:00Z",
      },
    });
    sourcesFixture.set(running);
    await renderRegistry();

    const row = rowFor("SYNTHETIC running");
    expect(row.querySelector("[data-partner-state]")).toHaveTextContent(
      "Working: Reading pages",
    );
    expect(within(row).getByText("42%")).toBeInTheDocument();
    const bar = within(row).getByRole("progressbar");
    expect(bar).toHaveAttribute("aria-valuenow", "42");
  });
});

describe("SubjectRegistry — ingestion report", () => {
  it("links a chapter that didn't pass checks to a plain-language report", async () => {
    const id = sourcesFixture.get(SYNTHETIC_SOURCE)!.source_id;
    sourcesFixture.set({
      ...sourcesFixture.get(id)!,
      state: "invalid",
      detail: "the bundle failed validation; see the report",
    });
    sourcesFixture.setReport(id, SYNTHETIC_REPORT);
    const openIngestedPdf = vi.fn();
    usePartnerStore.setState({ openIngestedPdf });
    await renderRegistry();

    expect(
      within(rowFor("SYNTHETIC not started")).queryByRole("button", {
        name: /report/i,
      }),
    ).toBeNull();
    fireEvent.click(
      within(rowFor("SYNTHETIC with visuals")).getByRole("button", {
        name: "Report",
      }),
    );

    const dialog = await screen.findByRole("dialog");
    expect(
      await within(dialog).findByText(
        /isn't taught by any concept in this chapter: G6-MATH-LO1\.2\.1/,
      ),
    ).toBeInTheDocument();
    // Zoovi's own fixes stay internal: only what the partner can fix is shown.
    expect(within(dialog).queryByText(/3 textbook figures need to be linked/)).toBeNull();
    expect(within(dialog).getByText(/You can fix this/)).toBeInTheDocument();
    expect(
      within(dialog).getAllByText("Concepts")[0].nextSibling,
    ).toHaveTextContent("8");
    expect(within(dialog).queryByRole("button", { name: /Technical details/ })).toBeNull();
    expect(openIngestedPdf).not.toHaveBeenCalled();
  });
});

describe("SubjectRegistry — visuals", () => {
  it("opens the popup without opening the PDF", async () => {
    const openIngestedPdf = vi.fn();
    usePartnerStore.setState({ openIngestedPdf });
    await renderRegistry();
    fireEvent.click(
      await screen.findByRole("button", { name: /Review visuals/ }),
    );
    expect(await screen.findByRole("dialog")).toBeInTheDocument();
    expect(
      await screen.findByRole("button", { name: "Open SYNTHETIC shape 1" }),
    ).toBeInTheDocument();
    expect(openIngestedPdf).not.toHaveBeenCalled();
  });
});

describe("SubjectRegistry — redraws", () => {
  it("shows running redraws on the row, and says when the last one is ready to review", async () => {
    visualsFixture.reset(() => []);
    const { makeVisual } = await import("@/test/msw/handlers/visuals");
    const rejected = makeVisual({ state: "rejected" });
    rejected.regeneration = {
      id: "regen-1",
      state: "claimed",
      attempts: 1,
      result_candidate_id: null,
      error: null,
      created_at: "2026-01-01T00:00:00Z",
      finished_at: null,
    };
    visualsFixture.set(rejected);
    await renderRegistry();

    const row = rowFor("SYNTHETIC with visuals");
    expect(await within(row).findByTitle("1 redraw still drawing")).toBeInTheDocument();
    expect(screen.queryByText(/All redraws for/)).toBeNull();

    // The worker finishes: a new version waits for review. Closing the popup re-reads the tallies.
    const next = makeVisual({ parent_id: rejected.id });
    visualsFixture.set(next);
    rejected.regeneration = {
      ...rejected.regeneration,
      state: "done",
      result_candidate_id: next.id,
      finished_at: "2026-01-01T00:02:00Z",
    };
    fireEvent.click(within(row).getByRole("button", { name: /Review visuals/ }));
    fireEvent.click(await screen.findByRole("button", { name: "Close" }));

    const notice = (
      await screen.findByText(
        /All redraws for SYNTHETIC with visuals are done: 1 ready to review/,
      )
    ).closest("div")!;
    expect(within(row).queryByTitle(/still drawing/)).toBeNull();

    fireEvent.click(
      within(notice).getByRole("button", { name: "Review them" }),
    );
    const list = await screen.findByRole("list", { name: "Redraws" });
    expect(within(list).getByText("Ready to review")).toBeInTheDocument();
    expect(screen.queryByText(/All redraws for/)).toBeNull();
  });
});
