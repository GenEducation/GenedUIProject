import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";

vi.mock("@/features/auth/authService", () => ({
  requestPasswordReset: vi.fn(),
  resetPassword: vi.fn(),
}));

import { requestPasswordReset, resetPassword } from "@/features/auth/authService";
import ForgotPasswordPage from "../page";

const requestPasswordResetMock = vi.mocked(requestPasswordReset);
const resetPasswordMock = vi.mocked(resetPassword);

beforeEach(() => {
  requestPasswordResetMock.mockReset().mockResolvedValue({ success: true, message: "sent" });
  resetPasswordMock.mockReset().mockResolvedValue({ success: true, message: "ok" });
});

function requestOtp(email = "kid@example.com") {
  fireEvent.change(screen.getByLabelText("Email address"), {
    target: { value: email },
  });
  fireEvent.click(screen.getByRole("button", { name: /send code/i }));
}

describe("forgot-password page", () => {
  it("requests an OTP and advances to the reset step", async () => {
    render(<ForgotPasswordPage />);
    requestOtp("kid@example.com");

    await waitFor(() => expect(requestPasswordResetMock).toHaveBeenCalledWith("kid@example.com"));
    await waitFor(() => expect(screen.getByText(/we sent a code to/i)).toHaveTextContent("kid@example.com"));
  });

  it("resets the password and shows the success state", async () => {
    render(<ForgotPasswordPage />);
    requestOtp("kid@example.com");
    await waitFor(() => screen.getByLabelText("6-digit code"));

    fireEvent.change(screen.getByLabelText("6-digit code"), { target: { value: "654321" } });
    const password = screen.getByLabelText("New password");
    const confirm = screen.getByLabelText("Confirm new password");
    fireEvent.change(password, { target: { value: "Mangoes8" } });
    fireEvent.change(confirm, { target: { value: "Mangoes8" } });
    fireEvent.click(screen.getByRole("button", { name: /reset password/i }));

    await waitFor(() =>
      expect(resetPasswordMock).toHaveBeenCalledWith({
        email: "kid@example.com",
        otp_code: "654321",
        new_password: "Mangoes8",
      }),
    );
    await waitFor(() => expect(screen.getByRole("heading", { name: "Password reset" })).toBeInTheDocument());
  });

  it("blocks a password the backend would refuse (no uppercase)", async () => {
    render(<ForgotPasswordPage />);
    requestOtp("kid@example.com");
    await waitFor(() => screen.getByLabelText("6-digit code"));

    fireEvent.change(screen.getByLabelText("6-digit code"), { target: { value: "654321" } });
    const password = screen.getByLabelText("New password");
    const confirm = screen.getByLabelText("Confirm new password");
    fireEvent.change(password, { target: { value: "abcdefg1" } });
    fireEvent.change(confirm, { target: { value: "abcdefg1" } });
    fireEvent.click(screen.getByRole("button", { name: /reset password/i }));

    expect(screen.getByText("Password needs an uppercase letter")).toBeInTheDocument();
    expect(resetPasswordMock).not.toHaveBeenCalled();
  });

  it("says what's missing, on the field, and focuses it", async () => {
    render(<ForgotPasswordPage />);
    fireEvent.click(screen.getByRole("button", { name: /send code/i }));

    const email = screen.getByLabelText("Email address");
    expect(email).toHaveAttribute("aria-invalid", "true");
    expect(email).toHaveAccessibleDescription("Enter the email address on your account.");
    await waitFor(() => expect(email).toHaveFocus());
    expect(requestPasswordResetMock).not.toHaveBeenCalled();
  });
});
