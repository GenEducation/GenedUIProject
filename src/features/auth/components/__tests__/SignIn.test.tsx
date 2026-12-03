import { describe, it, expect, vi } from "vitest";
import { useState, type FormEvent } from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { GoogleOAuthProvider } from "@react-oauth/google";

import { SignIn } from "../SignIn";

/** SignIn with the page's job done in miniature: required-field validation into `errors`. */
function Harness({ root }: { root?: string }) {
  const [data, setData] = useState({ username: "", password: "" });
  const [errors, setErrors] = useState<Record<string, string>>(root ? { root } : {});
  return (
    <GoogleOAuthProvider clientId="test">
      <SignIn
        loginData={data}
        onChange={(e) => setData((d) => ({ ...d, [e.target.name]: e.target.value }))}
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          const next: Record<string, string> = {};
          if (!data.username) next.username = "Enter your username.";
          if (!data.password) next.password = "Enter your password.";
          setErrors(next);
        }}
        isSigningIn={false}
        errors={errors}
        onGoogleSuccess={vi.fn()}
      />
    </GoogleOAuthProvider>
  );
}

describe("SignIn", () => {
  it("labels both fields and sets autocomplete for password managers", () => {
    render(<Harness />);
    expect(screen.getByLabelText("Username")).toHaveAttribute("autocomplete", "username");
    expect(screen.getByLabelText("Password")).toHaveAttribute("autocomplete", "current-password");
  });

  it("has no dead 'Remember this session' checkbox", () => {
    render(<Harness />);
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
  });

  it("links errors to their fields and focuses the first one", async () => {
    render(<Harness />);
    fireEvent.click(screen.getByRole("button", { name: "Log in" }));
    const username = screen.getByLabelText("Username");
    expect(username).toHaveAttribute("aria-invalid", "true");
    expect(username).toHaveAccessibleDescription("Enter your username.");
    expect(screen.getByLabelText("Password")).toHaveAccessibleDescription("Enter your password.");
    await waitFor(() => expect(username).toHaveFocus());
  });

  it("announces a sign-in failure", () => {
    render(<Harness root="Invalid username or password" />);
    expect(screen.getByRole("alert")).toHaveTextContent("Invalid username or password");
  });

  it("toggles the password's visibility with a labelled button", () => {
    render(<Harness />);
    const password = screen.getByLabelText("Password");
    fireEvent.click(screen.getByRole("button", { name: "Show password" }));
    expect(password).toHaveAttribute("type", "text");
    expect(screen.getByRole("button", { name: "Hide password" })).toHaveAttribute("aria-pressed", "true");
  });
});
