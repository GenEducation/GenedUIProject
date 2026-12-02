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
  useOnboardingStore.setState({ users: {} });
  // Keep the status call from running: each test sets the phase it needs.
  usePlacementStore.setState({ phase: "checking", checkStatus: vi.fn(async () => {}) });
});

describe("OnboardingFlow: one trail, one stop at a time", () => {
  it("opens on the name for a new student", () => {
    useStudentStore.getState().setStudentProfile({ ...profile, name: "" });
    render(<OnboardingFlow />);
    expect(screen.getAllByRole("dialog")).toHaveLength(1);
    expect(screen.getByRole("heading", { name: "Welcome to Zoovi" })).toBeInTheDocument();
    expect(screen.getByLabelText("Your name")).toBeInTheDocument();
    expect(screen.getByText("Step 1 of 3")).toBeInTheDocument();
  });

  it("puts nothing up for a returning student while the status is unknown, or once it's done", () => {
    useStudentStore.getState().setStudentProfile({ ...profile, name: "Ada", tutor_voice: "v1" });
    const { rerender } = render(<OnboardingFlow />);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    act(() => usePlacementStore.setState({ phase: "unavailable" }));
    rerender(<OnboardingFlow />);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("ends the test on one finish screen, which closes onboarding and the test", () => {
    useStudentStore.getState().setStudentProfile({ ...profile, name: "Ada", tutor_voice: "v1" });
    useOnboardingStore.setState({ users: { s1: { inProgress: true, voiceConfirmed: true } } });
    usePlacementStore.setState({ phase: "complete", subjects: ["English", "Science"], totalItems: 12 });
    render(<OnboardingFlow />);
    expect(screen.getByText("Test finished")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Go to my dashboard/ }));
    expect(useOnboardingStore.getState().users.s1.inProgress).toBe(false);
    expect(usePlacementStore.getState().phase).toBe("unavailable");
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
