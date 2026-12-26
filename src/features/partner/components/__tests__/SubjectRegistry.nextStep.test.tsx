import { describe, it, expect, beforeEach, vi } from "vitest";
import {
  render,
  screen,
  fireEvent,
  within,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { makeSource, sourcesFixture } from "@/test/msw/handlers/sources";
import { visualsFixture } from "@/test/msw/handlers/visuals";
import { usePartnerStore } from "@/features/partner/store/usePartnerStore";

vi.mock("framer-motion", async () =>
  (await import("../visuals/__tests__/framerPassthrough")).framerPassthrough(),
);
vi.mock("../IngestedPdfViewer", () => ({ IngestedPdfViewer: () => null }));

import { SubjectRegistry } from "../SubjectRegistry";

const noQuestions = makeSource({
  source_id: "synthetic-no-questions",
  state: "invalid",
  detail: "the bundle failed validation; see the report",
  has_report: true,
  chapter: {
    ordinal: 2,
    title: "SYNTHETIC no questions",
    first_pdf_page: 1,
    last_pdf_page: 1,
  },
  progress: {
    stage: "submit",
    step: 8,
    steps: 9,
    done: 1,
    total: 1,
    percent: 100,
    updated_at: "2026-10-13T10:27:00Z",
    counts: {
      pages: 1,
      questions: 0,
      questions_removed: 3,
      violations: 1,
      model_calls: 0,
    },
    findings: { single_component_share: 1, plan_gate_order: 1 },
  },
  outcome: {
    next_step: "upload_pages_with_questions",
    findings: [
      { check: "plan_gate_order", count: 1, owner: "gened" },
      { check: "single_component_share", count: 1, owner: "partner" },
    ],
    can_run_again: false,
    run_again_blocked: "same_result",
  },
});

beforeEach(() => {
  visualsFixture.reset();
  sourcesFixture.reset(() => [noQuestions]);
  usePartnerStore.setState({
    subjects: [],
    subjectFilters: {},
    subjectPagination: { total_count: 0, limit: 20, offset: 0 },
  });
});

describe("SubjectRegistry — the next step after a run", () => {
  it("offers an upload prefilled from the chapter, and no re-run", async () => {
    const onUpload = vi.fn();
    render(<SubjectRegistry onUploadClick={onUpload} />);
    await screen.findByText("SYNTHETIC no questions");
    expect(screen.getByText(/Upload the right pages/)).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /run again|run ingestion again|start again|retry|re-run|rerun|try again/i }),
    ).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Upload again" }));
    expect(onUpload).toHaveBeenCalledWith(
      expect.objectContaining({ source_id: "synthetic-no-questions" }),
    );
  });

  it("shows plain check names, never a finding code, in the run details", async () => {
    render(<SubjectRegistry onUploadClick={vi.fn()} />);
    await screen.findByText("SYNTHETIC no questions");
    fireEvent.click(screen.getByRole("button", { name: /^Progress$/ }));
    const panel = screen.getByRole("region", {
      name: "SYNTHETIC no questions: progress",
    });
    expect(panel).not.toHaveTextContent(/single_component_share|plan_gate_order/);
    expect(panel).not.toHaveTextContent(/\b(invalid|failed)\b/i);
    fireEvent.click(screen.getByRole("button", { name: /Show all \d steps/ }));
    const steps = screen.getByRole("group", { name: "Preparation steps" });
    expect(
      within(steps).getByText(/Skipped: the chapter did not pass its checks/),
    ).toBeInTheDocument();
  });
});

describe("SubjectRegistry — a published chapter", () => {
  it("shows Live, no publish button and no raw state once published", async () => {
    sourcesFixture.reset(() => [
      makeSource({
        source_id: "synthetic-published",
        state: "ready",
        chapter: {
          ordinal: 3,
          title: "SYNTHETIC published",
          first_pdf_page: 1,
          last_pdf_page: 1,
        },
        release: {
          batch_id: "b-1",
          state: "published",
          staged_at: "2026-10-13T10:31:00Z",
          published_at: "2026-10-13T10:40:00Z",
        },
      }),
    ]);
    render(<SubjectRegistry onUploadClick={vi.fn()} />);
    expect(await screen.findByText("Live")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Publish|Review & publish/ }),
    ).not.toBeInTheDocument();
  });

  it("shows a working chapter's progress with Stop, and nothing to re-run, even when it has been quiet for a while", async () => {
    const quiet = makeSource({
      source_id: "synthetic-quiet-run",
      state: "running",
      chapter: {
        ordinal: 3,
        title: "SYNTHETIC quiet run",
        first_pdf_page: 1,
        last_pdf_page: 1,
      },
      started_at: "2026-10-13T09:00:00Z",
      progress: {
        stage: "questions",
        step: 5,
        steps: 9,
        done: 0,
        total: 0,
        percent: 50,
        updated_at: "2026-10-13T09:05:00Z",
      },
    });
    sourcesFixture.reset(() => [quiet]);
    render(<SubjectRegistry onUploadClick={vi.fn()} />);
    await screen.findByText("SYNTHETIC quiet run");
    expect(document.querySelector("[data-partner-state]")).toHaveTextContent("Working: ");
    expect(screen.getByText("50%")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Stop" })).toBeInTheDocument();
    expect(screen.queryByText(/^No update since /)).toBeNull();
    expect(screen.queryByRole("button", { name: /run again|run ingestion again|start again|retry|re-run|rerun|try again/i })).toBeNull();
  });

  it("tells the partner it is GenEd's problem, saves their work, and offers no button", async () => {
    const problem = makeSource({
      source_id: "synthetic-gened-problem",
      state: "failed",
      chapter: {
        ordinal: 6,
        title: "SYNTHETIC gened problem",
        first_pdf_page: 1,
        last_pdf_page: 1,
      },
      gened_problem: {
        kind: "lost",
        attempts: 3,
        at: "2026-10-13T09:05:00Z",
        message: "",
      },
    });
    sourcesFixture.reset(() => [problem]);
    render(<SubjectRegistry onUploadClick={vi.fn()} />);
    await screen.findByText("SYNTHETIC gened problem");
    expect(screen.getByText("Taking longer than expected")).toBeInTheDocument();
    expect(
      screen.getByText("Zoovi needs a little longer. Your work is saved; you don't need to do anything."),
    ).toBeInTheDocument();
    expect(screen.queryByText(/^(failed|invalid)$/i)).toBeNull();
    expect(
      screen.queryByRole("button", { name: /run again|run ingestion again|start again|retry|re-run|rerun|try again/i }),
    ).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /^Progress$/ }));
    expect(
      screen.queryByRole("button", { name: /run again|run ingestion again|start again|retry|re-run|rerun|try again/i }),
    ).toBeNull();
  });

  it("offers Publish only on a chapter that is ready to publish", async () => {
    const base = { state: "ready" as const, has_report: true, release: null };
    const toReview = makeSource({
      ...base,
      source_id: "synthetic-to-review",
      chapter: {
        ordinal: 5,
        title: "SYNTHETIC to review",
        first_pdf_page: 1,
        last_pdf_page: 1,
      },
      outcome: {
        next_step: "review_release",
        findings: [],
        can_run_again: true,
        run_again_blocked: null,
      },
    });
    const toFix = makeSource({
      ...base,
      source_id: "synthetic-to-fix",
      chapter: {
        ordinal: 6,
        title: "SYNTHETIC to fix",
        first_pdf_page: 1,
        last_pdf_page: 1,
      },
      outcome: {
        next_step: "contact_gened",
        findings: [],
        can_run_again: false,
        run_again_blocked: "same_result",
      },
    });
    sourcesFixture.reset(() => [toReview, toFix]);
    render(<SubjectRegistry onUploadClick={vi.fn()} />);
    await screen.findByText("SYNTHETIC to review");
    expect(screen.getAllByRole("button", { name: "Publish" })).toHaveLength(1);
    const row = document.querySelector(
      '[data-source-row="synthetic-to-fix"]',
    ) as HTMLElement;
    expect(within(row).queryByRole("button", { name: "Publish" })).toBeNull();
  });
});

describe("SubjectRegistry — the filter bar", () => {
  it("applies the filters on Enter, from the search box or a dropdown (no raw-status filter)", async () => {
    const user = userEvent.setup();
    render(<SubjectRegistry onUploadClick={vi.fn()} />);
    await screen.findByText("SYNTHETIC no questions");
    await user.click(screen.getByRole("button", { name: /Filters/ }));

    await user.type(
      screen.getByPlaceholderText("Book or chapter title..."),
      "nothing matches{Enter}",
    );
    await waitFor(() =>
      expect(usePartnerStore.getState().subjectFilters).toEqual({
        search: "nothing matches",
      }),
    );
    await waitFor(() =>
      expect(screen.queryByText("SYNTHETIC no questions")).toBeNull(),
    );

    await user.clear(screen.getByPlaceholderText("Book or chapter title..."));
    expect(screen.queryByRole("combobox", { name: "Status" })).toBeNull();
    screen.getByRole("combobox", { name: /Subject/ }).focus();
    await user.keyboard("{Enter}");
    await waitFor(() =>
      expect(usePartnerStore.getState().subjectFilters).toEqual({}),
    );
  });
});

describe("SubjectRegistry — Zoovi's prepared questions (backend ADR 0047)", () => {
  it("offers one decision review only when it is the server's next step", async () => {
    sourcesFixture.reset(() => [
      {
        ...noQuestions,
        has_authoring: true,
        outcome: {
          next_step: "review_questions",
          findings: [{ check: "assessment_bank_incomplete", count: 1, owner: "partner" }],
          can_run_again: false,
          run_again_blocked: "same_result",
        },
      },
      makeSource({ source_id: "synthetic-running", state: "running", has_authoring: true,
                   chapter: { ordinal: 3, title: "SYNTHETIC running", first_pdf_page: 1, last_pdf_page: 1 } }),
    ]); // prettier-ignore
    render(<SubjectRegistry onUploadClick={vi.fn()} />);
    await screen.findByText("SYNTHETIC running");
    expect(
      screen.getAllByRole("button", { name: "Review questions" }),
    ).toHaveLength(1);
  });
});
