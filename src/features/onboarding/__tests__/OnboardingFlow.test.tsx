import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { useStudentStore } from "@/features/student/store/useStudentStore";
import { usePlacementStore } from "@/features/placement/store/usePlacementStore";
import { useOnboardingStore } from "../store/useOnboardingStore";
import { OnboardingFlow } from "../components/OnboardingFlow";

vi.mock("next/navigation", async () => {
  const { createNextNavigationMock } = await import("@/test/helpers/nextNavigation");
  return createNextNavigationMock({ pathname: "/student" });
});

const profile = { user_id: "s1", username: "ada", email: "", role: "STUDENT" };

beforeEach(() => {
  useOnboardingStore.setState({ users: {}, welcomed: false });
  // Keep the status call from running: each test sets the phase it needs.
  usePlacementStore.setState({ phase: "checking", checkStatus: vi.fn(async () => {}) });
});

describe("OnboardingFlow: one trail, one stop at a time", () => {
  it("walks a new student from the welcome to the name", () => {
    useStudentStore.getState().setStudentProfile({ ...profile, name: "" });
    render(<OnboardingFlow />);
    expect(screen.getAllByRole("dialog")).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: /Let's go/ }));
    return screen.findByRole("heading", { name: "What should we call you?" });
  });

  it("puts nothing up for a returning student while the status is unknown, or once it's done", () => {
    useStudentStore.getState().setStudentProfile({ ...profile, name: "Ada", tutor_voice: "v1" });
    const { rerender } = render(<OnboardingFlow />);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    act(() => usePlacementStore.setState({ phase: "unavailable" }));
    rerender(<OnboardingFlow />);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("shows the test inside the trail, then the arrival, then lets go", async () => {
    useStudentStore.getState().setStudentProfile({ ...profile, name: "Ada", tutor_voice: "v1" });
    useOnboardingStore.setState({ users: { s1: { inProgress: true, voiceConfirmed: true } } });
    usePlacementStore.setState({ phase: "intro", subjects: ["English"], totalItems: 12 });
    render(<OnboardingFlow />);
    expect(screen.getAllByRole("dialog")).toHaveLength(1);
    expect(screen.getByLabelText("Placement test")).toBeInTheDocument();

    act(() => usePlacementStore.setState({ phase: "unavailable" }));
    fireEvent.click(await screen.findByRole("button", { name: /Go to my dashboard/ }));
    expect(useOnboardingStore.getState().users.s1.inProgress).toBe(false);
  });
});
