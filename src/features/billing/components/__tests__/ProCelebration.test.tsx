import { describe, it, expect, beforeEach } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { useStudentStore } from "@/features/student/store/useStudentStore";
import { useProCelebration } from "../../proCelebrationStore";
import { ProCelebration } from "../ProCelebration";

beforeEach(() => {
  useProCelebration.setState({ open: false, expiresAt: null });
  useStudentStore.setState({ studentProfile: { user_id: "u-synthetic", username: "synthetic", role: "STUDENT", grade: 6, ai_name: "zoovi" } });
});

describe("ProCelebration", () => {
  it("stays hidden until a payment goes through", () => {
    render(<ProCelebration />);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("opens with the unlock, the tutor and when Pro runs until, and closes", () => {
    render(<ProCelebration />);
    act(() => useProCelebration.getState().show("2027-01-02T00:00:00Z"));
    const dialog = screen.getByRole("dialog", { name: "You're Pro!" });
    expect(dialog).toHaveTextContent("Learn with Zoovi as much as you like");
    expect(dialog).toHaveTextContent("2 Jan 2027");
    fireEvent.click(screen.getByRole("button", { name: "Start learning" }));
    expect(useProCelebration.getState().open).toBe(false);
  });

  it("leaves the date out when the payment didn't say", () => {
    render(<ProCelebration />);
    act(() => useProCelebration.getState().show(null));
    expect(screen.getByRole("dialog")).toHaveTextContent("as much as you like.");
  });
});
