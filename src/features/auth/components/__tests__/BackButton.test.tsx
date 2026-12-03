import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";

import { BackButton } from "../BackButton";

const setReferrer = (value: string) => Object.defineProperty(document, "referrer", { value, configurable: true });

afterEach(() => {
  setReferrer("");
  vi.restoreAllMocks();
});

describe("BackButton", () => {
  it("is an icon button named Back that falls back to its page", () => {
    render(<BackButton fallback="/for-parents" logoHeight={30} />);
    const back = screen.getByRole("link", { name: "Back" });
    expect(back).toHaveAttribute("href", "/for-parents");
    expect(back).toHaveAttribute("title", "Back");
  });

  it("goes back through history when you came from another Zoovi page", () => {
    setReferrer(`${window.location.origin}/for-parents`);
    window.history.pushState({}, "", "/get-an-invite");
    const historyBack = vi.spyOn(window.history, "back").mockImplementation(() => {});
    render(<BackButton fallback="/" logoHeight={30} />);
    const click = new MouseEvent("click", { bubbles: true, cancelable: true, button: 0 });
    fireEvent(screen.getByRole("link", { name: "Back" }), click);
    expect(historyBack).toHaveBeenCalledTimes(1);
    expect(click.defaultPrevented).toBe(true);
  });

  it("follows its fallback link when you landed here from elsewhere", () => {
    setReferrer("https://www.google.com/");
    const historyBack = vi.spyOn(window.history, "back").mockImplementation(() => {});
    render(<BackButton fallback="/" logoHeight={30} />);
    const click = new MouseEvent("click", { bubbles: true, cancelable: true, button: 0 });
    fireEvent(screen.getByRole("link", { name: "Back" }), click);
    expect(historyBack).not.toHaveBeenCalled();
  });
});
