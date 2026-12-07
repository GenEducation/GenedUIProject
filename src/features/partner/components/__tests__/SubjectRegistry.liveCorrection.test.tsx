import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen, fireEvent, within } from "@testing-library/react";
import { makeSource, sourcesFixture } from "@/test/msw/handlers/sources";
import { visualsFixture } from "@/test/msw/handlers/visuals";
import { usePartnerStore } from "@/features/partner/store/usePartnerStore";

vi.mock("framer-motion", async () =>
  (await import("../visuals/__tests__/framerPassthrough")).framerPassthrough(),
);
vi.mock("../IngestedPdfViewer", () => ({ IngestedPdfViewer: () => null }));

import { SubjectRegistry } from "../SubjectRegistry";

const live = makeSource({
  source_id: "synthetic-live",
  state: "ready",
  chapter: {
    ordinal: 3,
    title: "SYNTHETIC live chapter",
    first_pdf_page: 1,
    last_pdf_page: 1,
  },
  release: {
    batch_id: "b-1",
    state: "published",
    staged_at: "2026-12-01T10:31:00Z",
    published_at: "2026-12-01T10:40:00Z",
  },
  outcome: {
    next_step: "none",
    findings: [],
    can_run_again: false,
    run_again_blocked: null,
    actions: [
      { step: "none", enabled: false, reason: "This chapter is published." },
      { step: "replace_published", enabled: true, reason: null },
    ],
    phase: null,
  },
});

beforeEach(() => {
  visualsFixture.reset();
  sourcesFixture.reset(() => [live]);
  usePartnerStore.setState({
    subjects: [],
    subjectFilters: {},
    subjectPagination: { total_count: 0, limit: 20, offset: 0 },
  });
});

describe("SubjectRegistry — correcting a live chapter", () => {
  it("offers Correct this chapter, and says learners keep their progress", async () => {
    render(<SubjectRegistry onUploadClick={vi.fn()} />);
    await screen.findByText("SYNTHETIC live chapter");
    expect(screen.queryByText(/not yet available/i)).toBeNull();
    fireEvent.click(
      screen.getByRole("button", { name: "Correct this chapter" }),
    );
    const dialog = screen.getByRole("dialog", { name: "Correct this chapter" });
    expect(
      within(dialog).getByTestId("live-correction-copy"),
    ).toHaveTextContent(/keep their progress/);
    expect(
      within(dialog).getByRole("button", { name: /learning outcomes/ }),
    ).toBeInTheDocument();
  });

  it("leads to the outcomes, the title, or a new upload", async () => {
    const onUpload = vi.fn();
    render(<SubjectRegistry onUploadClick={onUpload} />);
    await screen.findByText("SYNTHETIC live chapter");

    fireEvent.click(
      screen.getByRole("button", { name: "Correct this chapter" }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Upload the chapter again" }),
    );
    expect(onUpload).toHaveBeenCalledTimes(1);

    fireEvent.click(
      screen.getByRole("button", { name: "Correct this chapter" }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: /Correct the chapter.s title/ }),
    );
    const details = screen.getByRole("dialog", {
      name: "Correct the chapter's details",
    });
    // a live chapter keeps its book, edition and number: only the title can change
    expect(within(details).getByDisplayValue("SYNTHETIC Book")).toBeDisabled();
    expect(within(details).getByDisplayValue("3")).toBeDisabled();
    expect(
      within(details).getByDisplayValue("SYNTHETIC live chapter"),
    ).toBeEnabled();
  });

  it("offers no correction on a chapter that is not live", async () => {
    sourcesFixture.reset(() => [
      makeSource({ source_id: "synthetic-unpublished", state: "registered" }),
    ]);
    render(<SubjectRegistry onUploadClick={vi.fn()} />);
    await screen.findByText(/SYNTHETIC chapter/);
    expect(
      screen.queryByRole("button", { name: "Correct this chapter" }),
    ).toBeNull();
  });
});
