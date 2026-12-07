import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { AuthoringProblemNotice } from "../AuthoringProblemNotice";
import { sourcesService } from "../../services/sourcesService";
import { usePartnerStore } from "../../store/usePartnerStore";
import type { GenedProblem } from "../../types/sources";

const PROBLEM: GenedProblem = {
  kind: "authoring",
  attempts: 3,
  at: "2026-12-07T09:00:00Z",
  section_key: "s1",
  message: "",
  action: "try_again",
};

describe("AuthoringProblemNotice", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(usePartnerStore.getState(), "fetchSubjects").mockResolvedValue();
  });

  it("says it is GenEd's problem and queues the part's authoring again with Try again", async () => {
    const refill = vi
      .spyOn(sourcesService, "refillPart")
      .mockResolvedValue({} as never);
    const onRetried = vi.fn();
    render(
      <AuthoringProblemNotice
        sourceId="synthetic-1"
        problem={PROBLEM}
        onRetried={onRetried}
      />,
    );
    expect(
      screen.getByText(/GenEd had a problem preparing questions/),
    ).toBeTruthy();
    expect(screen.getByText(/Your work is saved/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await waitFor(() => expect(onRetried).toHaveBeenCalled());
    expect(refill).toHaveBeenCalledWith("synthetic-1", "s1");
  });

  it("retries the chapter's own authoring when the problem has no part", async () => {
    const refill = vi
      .spyOn(sourcesService, "refillPart")
      .mockResolvedValue({} as never);
    render(
      <AuthoringProblemNotice
        sourceId="synthetic-2"
        problem={{ ...PROBLEM, section_key: null }}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await waitFor(() =>
      expect(refill).toHaveBeenCalledWith("synthetic-2", null),
    );
  });

  it("shows the server's refusal and stays", async () => {
    vi.spyOn(sourcesService, "refillPart").mockRejectedValue(
      new Error("Questions are already being prepared for this chapter."),
    );
    render(<AuthoringProblemNotice sourceId="synthetic-3" problem={PROBLEM} />);
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(
      await screen.findByText(/already being prepared for this chapter/),
    ).toBeTruthy();
  });
});
