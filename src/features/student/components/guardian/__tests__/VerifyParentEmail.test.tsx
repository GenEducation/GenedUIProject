import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";

import { VerifyParentEmail } from "../VerifyParentEmail";

describe("VerifyParentEmail", () => {
  it("keeps a space after the email (it once read 'parent@example.comis really…')", () => {
    render(<VerifyParentEmail studentId="s1" parentEmail="parent@example.com" onVerified={vi.fn()} />);
    expect(screen.getByText(/Let's check/).textContent).toContain("parent@example.com is really your parent's address");
  });
});
