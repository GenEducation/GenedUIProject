import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { server } from "@/test/msw/server";
import { STUDENT_AVATAR_IDS } from "@/constants/studentAvatars";
import { useStudentStore } from "@/features/student/store/useStudentStore";
import { usePlacementStore } from "@/features/placement/store/usePlacementStore";
import { useOnboardingStore } from "../store/useOnboardingStore";
import { OnboardingFlow } from "../components/OnboardingFlow";

vi.mock("next/navigation", async () => {
  const { createNextNavigationMock } = await import("@/test/helpers/nextNavigation");
  return createNextNavigationMock({ pathname: "/student" });
});

const BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:0/test-api";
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

  it("previews the picked avatar at the top the moment a tile is tapped, before Continue", () => {
    useStudentStore.getState().setStudentProfile({ ...profile, name: "" });
    useStudentStore.getState().setAvatarId(STUDENT_AVATAR_IDS[0]);
    render(<OnboardingFlow />);
    const preview = () => screen.getByTestId("ob-avatar-preview");
    expect(preview()).toHaveAttribute("data-avatar", STUDENT_AVATAR_IDS[0]);

    const next = STUDENT_AVATAR_IDS[3];
    fireEvent.click(screen.getByRole("radio", { name: next.replace(/_/g, " ") }));
    expect(preview()).toHaveAttribute("data-avatar", next);
    expect(screen.getByRole("radio", { name: next.replace(/_/g, " ") })).toHaveAttribute("aria-checked", "true");
    // Still on the first step: nothing was submitted.
    expect(screen.getByLabelText("Your name")).toBeInTheDocument();
  });

  it("meets Zoovi with no way to rename it, and saves only the voice", async () => {
    let body: Record<string, unknown> | null = null;
    server.use(
      http.get(`${BASE}/voices`, () =>
        HttpResponse.json([{ id: "v1", label: "Asha", description: "Warm and calm.", is_default: true, sample_url: "/a.mp3" }]),
      ),
      http.patch(`${BASE}/auth/profile`, async ({ request }) => {
        body = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json({ access_token: "t", user_id: "s1", username: "ada", status: "ok", role: "STUDENT", tutor_voice: "v1" });
      }),
    );
    useStudentStore.getState().setStudentProfile({ ...profile, name: "Ada" });
    useOnboardingStore.setState({ users: { s1: { inProgress: true } } });
    usePlacementStore.setState({ phase: "intro", subjects: ["English"], totalItems: 12 });
    render(<OnboardingFlow />);

    expect(screen.getByRole("heading", { name: "Meet Zoovi" })).toBeInTheDocument();
    expect(screen.queryByLabelText(/Tutor.s name/i)).not.toBeInTheDocument();
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();

    const go = screen.getByRole("button", { name: "Continue" });
    await waitFor(() => expect(go).toBeEnabled());
    fireEvent.click(go);
    await waitFor(() => expect(useOnboardingStore.getState().users.s1.voiceConfirmed).toBe(true));
    expect(body).toEqual({ user_id: "s1", tutor_voice: "v1" });
  });
});
