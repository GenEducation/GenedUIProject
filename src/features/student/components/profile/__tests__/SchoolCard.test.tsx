import { describe, it, expect, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { useStudentStore } from "@/features/student/store/useStudentStore";

import { SchoolCard } from "../SchoolCard";

beforeEach(() => {
  useStudentStore.setState({
    studentProfile: { user_id: "u-synthetic", username: "synthetic", role: "STUDENT", grade: 6 },
    availablePartners: [],
    enrolledPartners: [],
    isEnrolledPartnersLoading: false,
  });
});

describe("School connection", () => {
  it("shows 'Not connected' as not done yet, never as an error", () => {
    render(<SchoolCard index={0} />);
    expect(screen.getByText("Not connected").className).not.toMatch(/danger/);
    expect(screen.getByRole("button", { name: /Link school/ })).toHaveAttribute("data-variant", "secondary");
  });

  it("as the page's Needs-you card, says so and leads with the action", () => {
    render(<SchoolCard index={0} featured />);
    expect(screen.getByText("Needs you")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Connect your school" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Link school/ })).toHaveAttribute("data-variant", "primary");
  });
});
