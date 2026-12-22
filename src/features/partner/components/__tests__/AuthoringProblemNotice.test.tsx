import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { AuthoringProblemNotice } from "../AuthoringProblemNotice";

describe("AuthoringProblemNotice", () => {
  it("says Zoovi needs longer, that the work is saved, and offers nothing to press", () => {
    render(<AuthoringProblemNotice />);
    expect(screen.getByText(/Zoovi needs a little longer/)).toBeTruthy();
    expect(screen.getByText(/Your work is saved/)).toBeTruthy();
    expect(screen.queryByRole("button")).toBeNull();
  });
});
