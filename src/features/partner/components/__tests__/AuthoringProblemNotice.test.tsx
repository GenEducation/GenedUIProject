import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { AuthoringProblemNotice } from "../AuthoringProblemNotice";

describe("AuthoringProblemNotice", () => {
  it("says GenEd is fixing it, that the work is saved, and offers nothing to press", () => {
    render(<AuthoringProblemNotice />);
    expect(screen.getByText(/GenEd is fixing this automatically/)).toBeTruthy();
    expect(screen.getByText(/your work is saved/)).toBeTruthy();
    expect(screen.queryByRole("button")).toBeNull();
  });
});
