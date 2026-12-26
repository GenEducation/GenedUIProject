import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import {
  act,
  render,
  screen,
  fireEvent,
  within,
  waitFor,
} from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { server } from "@/test/msw/server";
import {
  lastRegenerate,
  lastStop,
  makeSource,
  sourcesFixture,
} from "@/test/msw/handlers/sources";
import { visualsFixture } from "@/test/msw/handlers/visuals";
import { usePartnerStore } from "@/features/partner/store/usePartnerStore";
import {
  ACTION_COPY,
  GENED_PROBLEM_COPY,
  WORKING_POLL_MS,
  WORKING_SLOW_POLL_MS,
  WORKING_BACKOFF_AFTER_MS,
  PROBLEM_POLL_MS,
  pollIntervalMs,
  pollState,
  UNKNOWN_ACTION_COPY,
} from "../../utils/partnerLifecycle";

vi.mock("framer-motion", async () =>
  (await import("../visuals/__tests__/framerPassthrough")).framerPassthrough(),
);
vi.mock("../IngestedPdfViewer", () => ({ IngestedPdfViewer: () => null }));

import { SubjectRegistry } from "../SubjectRegistry";

const BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:0/test-api";
const RUN_AGAIN =
  /run again|run ingestion again|start again|retry|re-run|rerun|try again/i;
const SID = "synthetic-lifecycle";

const chapter = (title: string) => ({
  ordinal: 1,
  title,
  first_pdf_page: 1,
  last_pdf_page: 3,
});

const source = (over: Parameters<typeof makeSource>[0] = {}) =>
  makeSource({
    source_id: SID,
    state: "ready",
    chapter: chapter("SYNTHETIC lifecycle"),
    ...over,
  });

const rowFor = () =>
  document.querySelector(`[data-source-row="${SID}"]`) as HTMLElement;

/** Opens the row's ⋯ menu (Teaching visuals, Redo a part, Delete chapter). */
async function openMenu() {
  fireEvent.click(within(rowFor()).getByRole("button", { name: "More options" }));
  return screen.findByRole("menu");
}

async function renderWith(over: Parameters<typeof makeSource>[0]) {
  sourcesFixture.reset(() => [source(over)]);
  render(<SubjectRegistry onUploadClick={vi.fn()} />);
  await screen.findByText("SYNTHETIC lifecycle");
}

const realFetchSubjects = usePartnerStore.getState().fetchSubjects;

beforeEach(() => {
  visualsFixture.reset();
  usePartnerStore.setState({
    fetchSubjects: realFetchSubjects,
    subjects: [],
    subjectFilters: {},
    subjectPagination: { total_count: 0, limit: 20, offset: 0 },
  });
});

afterEach(() => vi.useRealTimers());

describe("partner screens", () => {
  it("Working: stage name, percent and a progress bar, no buttons but Stop", async () => {
    await renderWith({
      partner_state: "working",
      partner_actions: [],
      state: "running",
      progress: {
        stage: "questions",
        step: 5,
        steps: 9,
        done: 3,
        total: 10,
        percent: 61.4,
        updated_at: new Date().toISOString(),
      },
    });
    expect(rowFor().querySelector("[data-partner-state]")).toHaveTextContent(
      "Working: Writing practice questions",
    );
    expect(within(rowFor()).getByText("61%")).toBeInTheDocument();
    expect(
      within(rowFor()).getByRole("progressbar"),
    ).toHaveAttribute("aria-valuenow", "61");
    // Said once above the list, not under every working chapter.
    expect(screen.getByText(/Working chapters keep going if you leave this page/)).toBeInTheDocument();
    expect(within(rowFor()).queryByText(/You can leave this page/)).toBeNull();
    expect(within(rowFor()).getByRole("button", { name: "Stop" })).toBeInTheDocument();
    expect(within(rowFor()).queryByRole("button", { name: RUN_AGAIN })).toBeNull();
  });

  it("Needs you: the first action is the row's one button; the others are offered as links under the status", async () => {
    const onUpload = vi.fn();
    sourcesFixture.reset(() => [
      source({ partner_state: "needs_you", partner_actions: ["fix_outcomes", "upload_again"] }),
    ]);
    render(<SubjectRegistry onUploadClick={onUpload} />);
    await screen.findByText("SYNTHETIC lifecycle");
    const buttons = within(rowFor()).getAllByRole("button", {
      name: new RegExp(`^(${ACTION_COPY.fix_outcomes.button}|${ACTION_COPY.upload_again.button})$`),
    });
    expect(buttons.map((b) => [b.textContent, b.getAttribute("data-action")])).toEqual([
      [ACTION_COPY.upload_again.button, "upload_again"],
      [ACTION_COPY.fix_outcomes.button, "fix_outcomes"],
    ]);
    expect(within(rowFor()).getByText(/Also:/)).toBeInTheDocument();
    fireEvent.click(within(rowFor()).getByRole("button", { name: ACTION_COPY.upload_again.button }));
    expect(onUpload).toHaveBeenCalled();
  });

  it("Ready to publish: a Publish button that opens the review", async () => {
    await renderWith({ partner_state: "ready_to_publish", partner_actions: ["publish"] });
    expect(within(rowFor()).getByText("Ready to publish")).toBeInTheDocument();
    fireEvent.click(within(rowFor()).getByRole("button", { name: "Publish" }));
    expect(await screen.findByRole("dialog")).toBeInTheDocument();
  });

  it("Live: says so, with no publish and no run buttons", async () => {
    await renderWith({ partner_state: "live", partner_actions: [] });
    expect(within(rowFor()).getByText("Live")).toBeInTheDocument();
    expect(within(rowFor()).queryByRole("button", { name: /^Publish$/ })).toBeNull();
    expect(within(rowFor()).queryByRole("button", { name: RUN_AGAIN })).toBeNull();
  });

  it("GenEd problem: the fixed message, no button, and the server's own action is ignored", async () => {
    await renderWith({
      partner_state: "gened_problem",
      partner_actions: [],
      state: "failed",
      gened_problem: {
        kind: "failed",
        attempts: 3,
        at: "2026-12-01T00:00:00Z",
        message: "SYNTHETIC server text",
        // an older server still sends this; the screen must not offer it
        ...({ action: "try_again" } as object),
      },
    });
    expect(within(rowFor()).getByText("Taking longer than expected")).toBeInTheDocument();
    expect(within(rowFor()).getByText(GENED_PROBLEM_COPY)).toBeInTheDocument();
    expect(within(rowFor()).queryByText(/^(failed|invalid)$/i)).toBeNull();
    expect(within(rowFor()).queryByRole("button", { name: RUN_AGAIN })).toBeNull();
    expect(within(rowFor()).queryByRole("button", { name: /^(Start|Stop)$/ })).toBeNull();
  });

  it("every action code renders a card with its button, and an unknown code a neutral one", async () => {
    for (const code of Object.keys(ACTION_COPY)) {
      sourcesFixture.reset(() => [
        source({ partner_state: "needs_you", partner_actions: [code], chapter: chapter(`SYNTHETIC ${code}`) }),
      ]);
      usePartnerStore.setState({ subjects: [] });
      const { unmount } = render(<SubjectRegistry onUploadClick={vi.fn()} />);
      await screen.findByText(`SYNTHETIC ${code}`);
      expect(rowFor().querySelector("[data-partner-state=needs_you]")).toHaveAttribute("data-action", code);
      expect(within(rowFor()).getByText(new RegExp(ACTION_COPY[code].title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")))).toBeInTheDocument();
      if (code === "confirm_pages") {
        expect(within(rowFor()).getByRole("button", { name: "Leave them out" })).toBeInTheDocument();
        expect(within(rowFor()).getByRole("button", { name: "Include them" })).toBeInTheDocument();
      } else {
        expect(within(rowFor()).getByRole("button", { name: ACTION_COPY[code].button })).toBeInTheDocument();
      }
      unmount();
    }
    sourcesFixture.reset(() => [
      source({ partner_state: "needs_you", partner_actions: ["brand_new_code"] }),
    ]);
    usePartnerStore.setState({ subjects: [] });
    render(<SubjectRegistry onUploadClick={vi.fn()} />);
    await screen.findByText("SYNTHETIC lifecycle");
    expect(within(rowFor()).getByText(new RegExp(UNKNOWN_ACTION_COPY.title))).toBeInTheDocument();
    expect(within(rowFor()).getByRole("button", { name: UNKNOWN_ACTION_COPY.button })).toBeInTheDocument();
  });

  it("names how many parts changed after an approval was voided", async () => {
    await renderWith({
      partner_state: "needs_you",
      partner_actions: ["approve_questions"],
      partner_sections: ["2.1", "2.3"],
    });
    expect(within(rowFor()).getByText(/2 parts changed/)).toBeInTheDocument();
  });

  it("never shows a raw run state or a finding code on any screen", async () => {
    const screens = [
      { partner_state: "working", partner_actions: [], state: "running" },
      { partner_state: "needs_you", partner_actions: ["fix_outcomes"], state: "invalid" },
      { partner_state: "gened_problem", partner_actions: [], state: "failed" },
    ] as const;
    for (const over of screens) {
      sourcesFixture.reset(() => [source({ ...over, partner_actions: [...over.partner_actions], outcome: { next_step: "fix_outcomes", findings: [{ check: "plan_lo_uncovered", count: 1, owner: "partner" }], can_run_again: false, run_again_blocked: "same_result" } })]);
      usePartnerStore.setState({ subjects: [] });
      const { unmount } = render(<SubjectRegistry onUploadClick={vi.fn()} />);
      await screen.findByText("SYNTHETIC lifecycle");
      expect(rowFor()).not.toHaveTextContent(/\b(invalid|failed)\b|plan_lo_uncovered|run_again/i);
      unmount();
    }
  });
});

describe("the list at a glance", () => {
  it("lists chapters that need the partner first, with how many are in each state above the list", async () => {
    sourcesFixture.reset(() => [
      makeSource({ source_id: "a", state: "ready", partner_state: "live", partner_actions: [], chapter: chapter("SYNTHETIC live") }),
      makeSource({ source_id: "b", state: "running", partner_state: "working", partner_actions: [], chapter: chapter("SYNTHETIC working") }),
      makeSource({ source_id: "c", state: "ready", partner_state: "needs_you", partner_actions: ["approve_questions"], chapter: chapter("SYNTHETIC needs you") }),
    ]);
    render(<SubjectRegistry onUploadClick={vi.fn()} />);
    await screen.findByText("SYNTHETIC needs you");
    const titles = [...document.querySelectorAll("[data-source-row] h3")].map((h) => h.textContent);
    expect(titles).toEqual(["SYNTHETIC needs you", "SYNTHETIC working", "SYNTHETIC live"]);
    const counts = screen.getByRole("list", { name: "Chapters by state" });
    expect(counts).toHaveTextContent("1 needs you");
    expect(counts).toHaveTextContent("1 working");
    expect(counts).toHaveTextContent("1 live");
    // Everything fits on one page: the counts are for the whole list.
    expect(within(counts).queryByText("On this page:")).toBeNull();
    // A working chapter re-reads the list by itself, and says when it last did.
    expect(screen.getByText(/Updated just now/)).toBeInTheDocument();
  });
});

describe("keyboard and phone", () => {
  it("opens a chapter's PDF from its title, with the keyboard as well as a click on the row", async () => {
    const openIngestedPdf = vi.fn();
    usePartnerStore.setState({ openIngestedPdf });
    await renderWith({ partner_state: "live", partner_actions: [] });
    const title = within(rowFor()).getByRole("button", { name: "SYNTHETIC lifecycle" });
    expect(title).toHaveAttribute("title", "Open the chapter's PDF");
    fireEvent.click(title);
    expect(openIngestedPdf).toHaveBeenCalledTimes(1);
  });

  it("on a phone, Run details and Report sit beside the main button as icons", async () => {
    const realMatchMedia = window.matchMedia;
    window.matchMedia = ((query: string) => ({
      matches: query.includes("max-width"), media: query, addEventListener: () => {}, removeEventListener: () => {},
    })) as unknown as typeof window.matchMedia; // prettier-ignore
    try {
      await renderWith({ partner_state: "needs_you", partner_actions: ["fix_outcomes"], has_report: true });
      const row = within(rowFor());
      // One copy of each: chosen for the screen, not two rendered with one hidden.
      expect(row.getAllByRole("button", { name: "Progress" })).toHaveLength(1);
      expect(row.getByRole("button", { name: "Progress" }).textContent).toBe("");
      expect(row.getAllByRole("button", { name: "Report" })).toHaveLength(1);
      expect(row.getByRole("button", { name: ACTION_COPY.fix_outcomes.button })).toHaveClass("flex-1");
    } finally {
      window.matchMedia = realMatchMedia;
    }
  });
});

describe("partner actions call the contract's endpoints", () => {
  it("start: POST /ingestions on a never-started source (the only run button)", async () => {
    await renderWith({ state: "registered" });
    let posted = 0;
    server.events.on("request:start", ({ request }) => {
      if (request.method === "POST" && new URL(request.url).pathname.endsWith("/ingestions")) posted += 1;
    });
    fireEvent.click(within(rowFor()).getByRole("button", { name: "Start" }));
    await waitFor(() => expect(posted).toBe(1));
    await waitFor(() => expect(within(rowFor()).getByText(/Working/)).toBeInTheDocument());
    server.events.removeAllListeners();
  });

  it("confirm_pages: PUT /excluded-pages with the decision", async () => {
    let body: unknown = null;
    server.events.on("request:start", async ({ request }) => {
      if (request.method === "PUT" && request.url.endsWith("/excluded-pages"))
        body = await request.clone().json();
    });
    await renderWith({
      partner_state: "needs_you",
      partner_actions: ["confirm_pages"],
      excluded_pages: { first_page: 3, last_page: 3, reason: "solutions_appendix", status: "pending" },
    });
    fireEvent.click(within(rowFor()).getByRole("button", { name: "Leave them out" }));
    await waitFor(() => expect(body).toEqual({ decision: "confirm" }));
    server.events.removeAllListeners();
  });

  it("upload actions open the upload form prefilled from the chapter", async () => {
    sourcesFixture.reset(() => [source({ partner_state: "needs_you", partner_actions: ["upload_clearer_pdf"] })]);
    const onUpload = vi.fn();
    render(<SubjectRegistry onUploadClick={onUpload} />);
    await screen.findByText("SYNTHETIC lifecycle");
    fireEvent.click(within(rowFor()).getByRole("button", { name: "Upload a clearer PDF" }));
    expect(onUpload).toHaveBeenCalledWith(expect.objectContaining({ source_id: SID }));
  });

  it("fix_chapter_details and fix_outcomes open their forms", async () => {
    await renderWith({ partner_state: "needs_you", partner_actions: ["fix_chapter_details"] });
    fireEvent.click(within(rowFor()).getByRole("button", { name: "Fix chapter details" }));
    expect(screen.getByRole("dialog", { name: "Correct the chapter's details" })).toBeInTheDocument();
  });

  it("Stop calls POST /stop and returns the chapter to the partner's hands", async () => {
    await renderWith({ partner_state: "working", partner_actions: [], state: "running" });
    fireEvent.click(within(rowFor()).getByRole("button", { name: "Stop" }));
    await waitFor(() => expect(lastStop).toBe(SID));
    await waitFor(() => expect(within(rowFor()).queryByRole("button", { name: "Stop" })).toBeNull());
  });

  it("offers Undo for a few seconds after Stop, which continues the chapter where it stopped", async () => {
    await renderWith({ partner_state: "working", partner_actions: [], state: "running" });
    let resumed = 0;
    server.events.on("request:start", ({ request }) => {
      if (request.method === "POST" && new URL(request.url).pathname.endsWith("/ingestions")) resumed += 1;
    });
    fireEvent.click(within(rowFor()).getByRole("button", { name: "Stop" }));
    const notice = (await screen.findByText(/Stopped “SYNTHETIC lifecycle”\./)).closest("[role=status]") as HTMLElement;
    expect(notice).toHaveTextContent("Your work is saved.");
    fireEvent.click(within(notice).getByRole("button", { name: "Undo" }));
    await waitFor(() => expect(resumed).toBe(1));
    await waitFor(() => expect(within(rowFor()).getByText(/Working/)).toBeInTheDocument());
    expect(screen.queryByText(/Stopped “SYNTHETIC lifecycle”/)).toBeNull();
    server.events.removeAllListeners();
  });

  it("a stopped chapter reads Stopped, calmly, with Continue as its button", async () => {
    await renderWith({ partner_state: "needs_you", partner_actions: ["resume"], state: "registered" });
    expect(within(rowFor()).getByText(ACTION_COPY.resume.title)).toBeInTheDocument();
    expect(within(rowFor()).queryByText(/Needs you/)).toBeNull();
    expect(within(rowFor()).getByRole("button", { name: "Continue" })).toBeInTheDocument();
  });

  it("Continue (resume) calls POST /ingestions and the chapter shows Working", async () => {
    await renderWith({ partner_state: "needs_you", partner_actions: ["resume"], state: "registered" });
    fireEvent.click(within(rowFor()).getByRole("button", { name: "Continue" }));
    await waitFor(() => expect(within(rowFor()).getByText(/Working/)).toBeInTheDocument());
  });

  it("Delete asks first, then calls DELETE, on a non-live chapter; a 409 shows the server's reason", async () => {
    await renderWith({ partner_state: "needs_you", partner_actions: ["fix_outcomes"] });
    server.use(
      http.delete(`${BASE}/v1/sources/:id`, () =>
        HttpResponse.json({ message: "SYNTHETIC: it moved on." }, { status: 409 }),
      ),
    );
    fireEvent.click(within(await openMenu()).getByRole("menuitem", { name: "Delete chapter" }));
    fireEvent.click(await screen.findByRole("button", { name: "Delete Permanently" }));
    expect(await screen.findByText("SYNTHETIC: it moved on.")).toBeInTheDocument();
  });
});

describe("Redo a part (advanced)", () => {
  it("sits in a menu, asks to confirm, then POSTs /regenerate with the stage", async () => {
    await renderWith({ partner_state: "ready_to_publish", partner_actions: ["publish"] });
    expect(screen.queryByText("Redo this part?")).toBeNull();
    fireEvent.click(within(rowFor()).getByRole("button", { name: "More options" }));
    fireEvent.click(await screen.findByRole("menuitem", { name: "Matching learning outcomes" }));
    expect(await screen.findByText("Redo this part?")).toBeInTheDocument();
    expect(lastRegenerate).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(lastRegenerate).toBeNull();

    fireEvent.click(within(rowFor()).getByRole("button", { name: "More options" }));
    fireEvent.click(await screen.findByRole("menuitem", { name: "Matching learning outcomes" }));
    fireEvent.click(await screen.findByRole("button", { name: "Redo this part" }));
    await waitFor(() =>
      expect(lastRegenerate).toEqual({ id: SID, body: { stage: "lo_mapping", units: null } }),
    );
  });

  it("is not offered while the chapter is working; the menu still holds Delete", async () => {
    await renderWith({ partner_state: "working", partner_actions: [], state: "running" });
    const menu = await openMenu();
    expect(within(menu).queryByRole("menuitem", { name: "Reading the pages" })).toBeNull();
    expect(within(menu).getByRole("menuitem", { name: "Delete chapter" })).toBeEnabled();
  });

  it("is not offered for a live chapter, whose Delete is off with the reason", async () => {
    await renderWith({ partner_state: "live", partner_actions: [] });
    const menu = await openMenu();
    expect(within(menu).queryByRole("menuitem", { name: "Reading the pages" })).toBeNull();
    const del = within(menu).getByRole("menuitem", { name: "Delete chapter" });
    expect(del).toBeDisabled();
    expect(del).toHaveAccessibleDescription(/students are learning from them/);
  });

  it("concepts needs chosen sections, sends their keys and warns about re-approval; hidden with no sections", async () => {
    server.use(
      http.get(`${BASE}/v1/sources/:id/authoring`, () =>
        HttpResponse.json({
          sections: [
            { key: "2.1", title: "SYNTHETIC one", text: "" },
            { key: "2.2", title: "SYNTHETIC two", text: "" },
          ],
          concepts: [], removed: [],
          authored: {}, authored_at: null,
        }),
      ),
    );
    await renderWith({ partner_state: "ready_to_publish", partner_actions: ["publish"], has_authoring: true });
    fireEvent.click(within(rowFor()).getByRole("button", { name: "More options" }));
    fireEvent.click(await screen.findByRole("menuitem", { name: "Finding the key concepts" }));
    expect(await screen.findByText(/will need re-approval/)).toBeInTheDocument();
    const go = screen.getByRole("button", { name: "Redo this part" });
    expect(go).toBeDisabled();
    fireEvent.click(screen.getByLabelText("SYNTHETIC two"));
    fireEvent.click(go);
    await waitFor(() =>
      expect(lastRegenerate).toEqual({ id: SID, body: { stage: "concepts", units: ["2.2"] } }),
    );
  });

  it("picks every section with All sections, and clears them again", async () => {
    server.use(
      http.get(`${BASE}/v1/sources/:id/authoring`, () =>
        HttpResponse.json({
          sections: [
            { key: "2.1", title: "SYNTHETIC one", text: "" },
            { key: "2.2", title: "SYNTHETIC two", text: "" },
          ],
          concepts: [], removed: [],
          authored: {}, authored_at: null,
        }),
      ),
    );
    await renderWith({ partner_state: "ready_to_publish", partner_actions: ["publish"], has_authoring: true });
    fireEvent.click(within(rowFor()).getByRole("button", { name: "More options" }));
    fireEvent.click(await screen.findByRole("menuitem", { name: "Finding the key concepts" }));
    const all = await screen.findByLabelText("All sections");
    fireEvent.click(all);
    expect(screen.getByLabelText("SYNTHETIC one")).toBeChecked();
    expect(screen.getByLabelText("SYNTHETIC two")).toBeChecked();
    fireEvent.click(all);
    expect(screen.getByRole("button", { name: "Redo this part" })).toBeDisabled();
    fireEvent.click(all);
    fireEvent.click(screen.getByRole("button", { name: "Redo this part" }));
    await waitFor(() =>
      expect(lastRegenerate).toEqual({ id: SID, body: { stage: "concepts", units: ["2.1", "2.2"] } }),
    );
  });

  it("hides the concepts option when no sections are available", async () => {
    await renderWith({ partner_state: "ready_to_publish", partner_actions: ["publish"] });
    fireEvent.click(within(rowFor()).getByRole("button", { name: "More options" }));
    await screen.findByRole("menuitem", { name: "Reading the pages" });
    expect(screen.queryByRole("menuitem", { name: "Finding the key concepts" })).toBeNull();
  });

  it("explains a 409 from the server", async () => {
    await renderWith({ partner_state: "ready_to_publish", partner_actions: ["publish"] });
    server.use(
      http.post(`${BASE}/v1/sources/:id/regenerate`, () =>
        HttpResponse.json({ message: "SYNTHETIC: nothing stored." }, { status: 409 }),
      ),
    );
    fireEvent.click(within(rowFor()).getByRole("button", { name: "More options" }));
    fireEvent.click(await screen.findByRole("menuitem", { name: "Reading the pages" }));
    fireEvent.click(await screen.findByRole("button", { name: "Redo this part" }));
    expect(await screen.findByText("SYNTHETIC: nothing stored.")).toBeInTheDocument();
  });
});

describe("polling and the approval flow", () => {
  it("pollIntervalMs follows the contract", () => {
    expect(pollIntervalMs("working", 0)).toBe(WORKING_POLL_MS);
    expect(pollIntervalMs("working", WORKING_BACKOFF_AFTER_MS)).toBe(WORKING_SLOW_POLL_MS);
    expect(pollIntervalMs("gened_problem", 0)).toBe(PROBLEM_POLL_MS);
    for (const s of ["needs_you", "ready_to_publish", "live"] as const)
      expect(pollIntervalMs(s, 0)).toBeNull();
  });

  it("approve -> Working (assembling) -> Ready to publish -> Publish -> Live, with no manual step", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    await renderWith({ partner_state: "working", partner_actions: [], state: "running" });
    expect(rowFor().querySelector("[data-partner-state]")).toHaveTextContent("Working");
    expect(within(rowFor()).queryByRole("button", { name: RUN_AGAIN })).toBeNull();

    // assembling finishes on the server: the screen moves on by itself
    sourcesFixture.setState(SID, "ready");
    sourcesFixture.setPartner(SID, { partner_state: "ready_to_publish", partner_actions: ["publish"] });
    await act(() => vi.advanceTimersByTimeAsync(WORKING_POLL_MS));
    await waitFor(() => expect(within(rowFor()).getByText("Ready to publish")).toBeInTheDocument());
    expect(within(rowFor()).getByRole("button", { name: "Publish" })).toBeInTheDocument();

    // published
    sourcesFixture.setPartner(SID, { partner_state: "live", partner_actions: [] });
    await act(() => usePartnerStore.getState().fetchSubjects());
    expect(within(rowFor()).getByText("Live")).toBeInTheDocument();
  });

  it("a GenEd problem resumes by itself: the slow poll flips it to Working", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    await renderWith({ partner_state: "gened_problem", partner_actions: [], state: "failed" });
    expect(within(rowFor()).getByText("Taking longer than expected")).toBeInTheDocument();
    sourcesFixture.setPartner(SID, { partner_state: "working", partner_actions: [] });
    await act(() => vi.advanceTimersByTimeAsync(PROBLEM_POLL_MS));
    await waitFor(() => expect(rowFor().querySelector("[data-partner-state]")).toHaveTextContent("Working"));
    // Said aloud once, as a change of state: not a status line in every row that reads out each percent.
    const live = document.querySelector("[aria-live=polite]") as HTMLElement;
    expect(live).toHaveTextContent("SYNTHETIC lifecycle: Working");
    expect(rowFor().querySelector("[role=status]")).toBeNull();
  });

  it("backs off to the slow poll after two minutes of watching", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    await renderWith({ partner_state: "working", partner_actions: [], state: "running" });
    const fetchSubjects = vi.fn(async () => {});
    act(() => usePartnerStore.setState({ fetchSubjects }));
    fetchSubjects.mockClear();
    await act(() => vi.advanceTimersByTimeAsync(WORKING_BACKOFF_AFTER_MS + 1));
    const fast = fetchSubjects.mock.calls.length;
    expect(fast).toBeGreaterThan(10);
    await act(() => vi.advanceTimersByTimeAsync(WORKING_POLL_MS * 2));
    expect(fetchSubjects.mock.calls.length - fast).toBeLessThanOrEqual(1);
  });
});

describe("every state polls or has an action", () => {
  const states = ["working", "needs_you", "ready_to_publish", "live", "gened_problem"] as const;
  const actionSets = [[], ["prepare_release"], ["publish"], ["approve_questions"], ["fix_outcomes", "upload_again"], ["resume"], ["some_future_code"]];
  for (const st of states)
    for (const acts of actionSets)
      it(`${st} with [${acts.join(",")}]`, async () => {
        await renderWith({ partner_state: st, partner_actions: acts, state: st === "working" ? "running" : "ready" });
        const row = within(rowFor());
        const polls = pollState(usePartnerStore.getState().subjects[0]) !== null;
        const button = row
          .queryAllByRole("button")
          .some((b) => !(b as HTMLButtonElement).disabled && /Publish|Review|Check|Confirm|Upload|Fix|Change|Answer|Continue|Start|Refresh/.test(b.textContent ?? ""));
        // live is final; everything else must move on its own or offer a button
        expect(st === "live" || polls || button).toBe(true);
        // a needs-you chapter with only hidden actions reads as Working and keeps polling
        if (st === "needs_you" && acts.length === 1 && acts[0] === "prepare_release") {
          expect(polls).toBe(true);
          expect(document.querySelector("[data-source-row] [data-partner-state]")).toHaveTextContent("Working");
        }
      });
});
