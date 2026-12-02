import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { useStudentStore } from "@/features/student/store/useStudentStore";
import { activeNavKey, studentNavItems } from "../navItems";

let pathname = "/student";
vi.mock("next/navigation", () => ({ usePathname: () => pathname, useRouter: () => ({ push: vi.fn() }) }));

import { StudentNav } from "../StudentNav";

const profile = (plan: "FREE" | "PRO") =>
  useStudentStore.setState({ studentProfile: { user_id: "u-synthetic", username: "synthetic", role: "STUDENT", grade: 6, plan } });

beforeEach(() => {
  pathname = "/student";
  profile("FREE");
});

describe("activeNavKey", () => {
  it.each([
    ["/student", "home"],
    ["/student/", "home"],
    ["/student/subjects/Science", "home"],
    ["/student/test", "home"],
    ["/student/report-card", "report"],
    ["/student/profile", "me"],
    ["/student/schedule", "schedule"],
    ["/student/assessments", "practice"],
    ["/student/lesson/abc", null],
    ["/student/chat", null],
  ])("%s → %s", (path, key) => {
    expect(activeNavKey(path)).toBe(key);
  });
});

describe("studentNavItems", () => {
  it("is Home, Report, Me with the flags off", () => {
    expect(studentNavItems({ practice: false, schedule: false }).map((i) => i.label)).toEqual(["Home", "Report", "Me"]);
  });
  it("adds Practice and Schedule when they're switched on (five still fit)", () => {
    expect(studentNavItems({ practice: true, schedule: true }).map((i) => i.label)).toEqual(["Home", "Practice", "Schedule", "Report", "Me"]);
  });
});

describe("StudentNav", () => {
  it("renders the sidebar and the dock (CSS shows one), each marking the current place", () => {
    pathname = "/student/profile";
    render(<StudentNav />);
    const navs = screen.getAllByRole("navigation", { name: "Main" });
    expect(navs).toHaveLength(2);
    const [sidebar, dock] = navs;
    expect(within(sidebar).getByRole("link", { name: "Profile" })).toHaveAttribute("aria-current", "page");
    expect(within(sidebar).getByRole("link", { name: "Report Card" })).toHaveAttribute("href", "/student/report-card");
    expect(within(dock).getByRole("link", { name: "Me" })).toHaveAttribute("aria-current", "page");
    expect(within(dock).getByRole("link", { name: "Home" })).not.toHaveAttribute("aria-current");
  });

  it("offers Unlock Pro (dock and sidebar) to a free student, and nothing to a Pro one", () => {
    const { unmount } = render(<StudentNav />);
    expect(screen.getAllByRole("button", { name: /Pro/ })).toHaveLength(2);
    unmount();
    profile("PRO");
    render(<StudentNav />);
    expect(screen.queryByRole("button", { name: /Pro/ })).toBeNull();
  });
});
