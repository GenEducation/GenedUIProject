import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { useStudentStore } from "@/features/student/store/useStudentStore";
import { usePlacementStore } from "@/features/placement/store/usePlacementStore";
import { useOnboardingStore } from "../store/useOnboardingStore";
import { PageHint } from "../hints/PageHint";

const route = vi.hoisted(() => ({ pathname: "/student" }));
vi.mock("next/navigation", async () => {
  const { createNextNavigationMock } = await import("@/test/helpers/nextNavigation");
  const nav = createNextNavigationMock();
  return { ...nav, usePathname: () => route.pathname };
});

const rect = Element.prototype.getBoundingClientRect;
const realIO = window.IntersectionObserver;

/** Every observed target is fully in view at once. */
class InViewObserver {
  constructor(private cb: IntersectionObserverCallback) {}
  observe(el: Element) {
    this.cb([{ target: el, intersectionRatio: 1, isIntersecting: true } as unknown as IntersectionObserverEntry], this as never);
  }
  disconnect() {}
  unobserve() {}
  takeRecords() { return []; }
}

beforeEach(() => {
  // jsdom lays nothing out: give every element a box so the hint finds its target.
  Element.prototype.getBoundingClientRect = () => ({ x: 20, y: 100, top: 100, left: 20, right: 420, bottom: 160, width: 400, height: 60, toJSON: () => ({}) });
  useStudentStore.getState().setStudentProfile({ user_id: "s1", username: "ada", email: "", role: "STUDENT", name: "Ada", ai_name: "Pip" });
  usePlacementStore.setState({ phase: "unavailable" });
  useOnboardingStore.setState({ users: {}, welcomed: false });
  route.pathname = "/student";
  window.IntersectionObserver = InViewObserver as never;
});

afterEach(() => {
  Element.prototype.getBoundingClientRect = rect;
  window.IntersectionObserver = realIO;
  document.body.innerHTML = "";
});

const page = (hint: string) => {
  const el = document.createElement("div");
  el.setAttribute("data-hint", hint);
  el.appendChild(document.createElement("div")); // the first card or tile, for hints that point at one
  document.body.appendChild(el);
};

describe("PageHint: each page explains itself once", () => {
  it("shows the dashboard's hint beside the subjects, then never again once closed", async () => {
    page("subjects");
    const { unmount } = render(<PageHint />);
    expect(await screen.findByRole("note", { name: "Pick a subject to begin" }, { timeout: 2000 })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Got it" }));
    expect(useOnboardingStore.getState().users.s1.hintsSeen).toEqual(["dashboard"]);
    unmount();
    render(<PageHint />);
    await act(() => new Promise((r) => setTimeout(r, 1200)));
    expect(screen.queryByRole("note")).not.toBeInTheDocument();
  });

  it("only shows on its own page, and fills in the tutor's name", async () => {
    route.pathname = "/student/profile";
    page("subjects");
    page("voice");
    render(<PageHint />);
    const note = await screen.findByRole("note", {}, { timeout: 2000 });
    expect(note).toHaveAccessibleName("Want a different voice?");
    expect(note).toHaveTextContent("Change Pip's voice here any time.");
  });

  it("waits while onboarding is still on", async () => {
    usePlacementStore.setState({ phase: "intro" });
    page("subjects");
    render(<PageHint />);
    await act(() => new Promise((r) => setTimeout(r, 1200)));
    expect(screen.queryByRole("note")).not.toBeInTheDocument();
  });

  it("steps aside while a dialog is open", async () => {
    page("subjects");
    const dialog = document.createElement("div");
    dialog.setAttribute("role", "dialog");
    dialog.setAttribute("aria-modal", "true");
    document.body.appendChild(dialog);
    render(<PageHint />);
    await act(() => new Promise((r) => setTimeout(r, 1200)));
    expect(screen.queryByRole("note")).not.toBeInTheDocument();
  });

  it("comes back after 'Show page tips again'", async () => {
    useOnboardingStore.setState({ users: { s1: { hintsSeen: ["dashboard"] } } });
    act(() => useOnboardingStore.getState().resetHints("s1"));
    page("subjects");
    render(<PageHint />);
    expect(await screen.findByRole("note", {}, { timeout: 2000 })).toBeInTheDocument();
    // and resetting tips doesn't re-arm the arrival
    expect(useOnboardingStore.getState().users.s1.inProgress).toBeFalsy();
  });
});
