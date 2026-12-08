import { describe, it, expect, afterEach } from "vitest";
import { render, screen, within, fireEvent } from "@testing-library/react";

import { initMore } from "../engine/more.js";
import { more } from "../engine/content-parents.js";
import { ParentsPage } from "../ParentsPage";

describe("Read more", () => {
  let undo: (() => void) | null = null;
  afterEach(() => {
    undo?.();
    undo = null;
    document.body.innerHTML = "";
  });

  const mount = (html: string) => {
    document.body.innerHTML = html;
    undo = initMore();
  };
  const buttons = () => [...document.querySelectorAll<HTMLButtonElement>(".more-btn")];

  it("opens only the box that was tapped, and closes it again", () => {
    mount(`<div>${more("First answer here")}${more("Second answer here")}</div>`);
    const [a, b] = buttons();
    fireEvent.click(a.querySelector(".more-l")!);
    expect(a).toHaveAttribute("aria-expanded", "true");
    expect(a.closest(".more")).toHaveClass("open");
    expect(b).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(a);
    expect(a).toHaveAttribute("aria-expanded", "false");
    expect(a.closest(".more")).not.toHaveClass("open");
  });

  it("keeps one answer open at a time inside a [data-more-group]", () => {
    mount(`<ul data-more-group><li>${more("One")}</li><li>${more("Two")}</li></ul>`);
    const [a, b] = buttons();
    fireEvent.click(a);
    fireEvent.click(b);
    expect(a).toHaveAttribute("aria-expanded", "false");
    expect(b).toHaveAttribute("aria-expanded", "true");
  });

  it("opens a beat's flip-twin with it", () => {
    mount(`<section data-b="hero">${more("Copy")}</section><section data-b="hero" class="flip-twin">${more("Copy")}</section>`);
    const [a, twin] = buttons();
    fireEvent.click(a);
    expect(twin).toHaveAttribute("aria-expanded", "true");
  });

  it("gives screen readers the sentence whole, not word by word", () => {
    mount(more("Zoovi gives you timely insights"));
    const p = document.querySelector(".more-body p")!;
    expect(p.querySelector(".sr-only")).toHaveTextContent("Zoovi gives you timely insights");
    expect(p.querySelector(".more-words")).toHaveAttribute("aria-hidden", "true");
  });

  it("stops listening once undone", () => {
    mount(more("Copy"));
    undo?.();
    undo = null;
    const [a] = buttons();
    fireEvent.click(a);
    expect(a).toHaveAttribute("aria-expanded", "false");
  });
});

describe("phone nav menu", () => {
  it("opens a sheet with every page, the invite and log in, and closes it", () => {
    // jsdom has no showModal: stand in for it so the sheet's open state can be read
    const proto = HTMLDialogElement.prototype as HTMLDialogElement & { showModal?: () => void };
    const had = proto.showModal;
    proto.showModal = function (this: HTMLDialogElement) {
      this.setAttribute("open", "");
    };
    const hadClose = proto.close;
    proto.close = function (this: HTMLDialogElement) {
      this.removeAttribute("open");
      this.dispatchEvent(new Event("close"));
    };
    try {
      render(<ParentsPage />);
      const menuBtn = screen.getByRole("button", { name: "Menu" });
      expect(menuBtn).toHaveAttribute("aria-expanded", "false");
      fireEvent.click(menuBtn);
      expect(menuBtn).toHaveAttribute("aria-expanded", "true");
      const sheet = document.getElementById("zv-nav-sheet")!;
      expect(sheet).toHaveAttribute("open");
      const links = within(sheet).getAllByRole("link").map((a) => a.textContent?.trim());
      expect(links).toEqual(["Home", "For Parents", "For Educators", "About", "FAQs", "Get an Invite", "Log in"]);
      expect(within(sheet).getByRole("link", { name: "For Parents" })).toHaveAttribute("aria-current", "page");
      fireEvent.click(within(sheet).getByRole("button", { name: "Close menu" }));
      expect(menuBtn).toHaveAttribute("aria-expanded", "false");
      expect(sheet).not.toHaveAttribute("open");
    } finally {
      proto.showModal = had;
      proto.close = hadClose;
    }
  });
});
