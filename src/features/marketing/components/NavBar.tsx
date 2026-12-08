"use client";

import { useEffect, useRef, useState } from "react";
import { useHydrated } from "@/hooks/useHydrated";
import { safeRedirect, withRedirect } from "@/features/auth/usePostAuthRedirect";
import { EDUCATOR_INVITE_HREF, INVITE_HREF, ROUTES, SKIP_INTRO_KEY, type SitePage } from "../routes";

function Arrow() {
  return (
    <svg className="arrow" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  );
}

/**
 * The marketing pages' top nav (navBar() in the prototypes' content.js): logo, Home, For Parents, For Educators,
 * About, FAQs, Log in, Get an Invite. The logo goes home through the Zoovi loader; the Home link goes straight to the hero.
 * It looks the same at every scroll position (a full-width bar on a solid paper ground: no change as the page
 * scrolls, so nothing re-lays-out or re-blurs while the scroll stories run). Its classes are set by hand, never by
 * React, because the Home story hides it (.hidden) until the opening loader has played.
 *
 * Links are plain anchors on purpose: each marketing page runs its own scroll and WebGL engines, and a full page
 * load between them (and out to the app) starts every page clean.
 */
export function NavBar({ current }: { current: SitePage }) {
  const ref = useRef<HTMLElement>(null);
  // Phones (styles/mobile.css): the page links fold into a menu sheet, a modal <dialog> (focus stays inside it, Esc
  // closes it, the page behind can't be tabbed to).
  const sheet = useRef<HTMLDialogElement>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  useEffect(() => {
    const d = sheet.current;
    if (!d) return;
    if (menuOpen && !d.open) d.showModal?.();
    if (!menuOpen && d.open) d.close();
  }, [menuOpen]);
  const hydrated = useHydrated();
  // AuthGuard sends a signed-out visitor here with `?redirect=<where they were going>` (a parent's invitation link,
  // say); Log in carries it on. Read after hydration only, so server and first client render agree.
  const authRedirect = hydrated ? safeRedirect(new URLSearchParams(window.location.search).get("redirect")) : null;
  const loginHref = withRedirect("/login", authRedirect);

  const here = (page: SitePage) => (current === page ? ({ "aria-current": "page" } as const) : {});
  const skipIntro = () => {
    try {
      sessionStorage.setItem(SKIP_INTRO_KEY, "1");
    } catch {
      // storage blocked: the home page simply plays its loader
    }
  };
  const inviteHref = current === "educators" ? EDUCATOR_INVITE_HREF : INVITE_HREF;
  const menuLinks: { page: SitePage; label: string; href: string; onClick?: () => void }[] = [
    { page: "home", label: "Home", href: ROUTES.home, onClick: skipIntro },
    { page: "parents", label: "For Parents", href: ROUTES.parents },
    { page: "educators", label: "For Educators", href: ROUTES.educators },
    { page: "about", label: "About", href: ROUTES.about },
    { page: "faq", label: "FAQs", href: ROUTES.faq },
  ];
  return (
    <header ref={ref} className="nav" data-current={current}>
      <a className="nav-logo" href={ROUTES.home} aria-label="Zoovi home">
        {/* eslint-disable-next-line @next/next/no-img-element -- the prototype's own sizing; next/image adds a wrapper */}
        <img src="/zoovi/zoovi-logo.png" alt="Zoovi" width={1063} height={365} />
      </a>
      <nav className="nav-pages" aria-label="Pages">
        <a className="nav-page" href={ROUTES.home} onClick={skipIntro} {...here("home")}>
          Home
        </a>
        <a className="nav-page" href={ROUTES.parents} {...here("parents")}>
          <span className="nav-for">For </span>Parents
        </a>
        <a className="nav-page" href={ROUTES.educators} {...here("educators")}>
          <span className="nav-for">For </span>Educators
        </a>
        <a className="nav-page" href={ROUTES.about} {...here("about")}>
          About
        </a>
        {/* hidden on the narrowest phones (site.css), where the footer and the invite forms still link to it */}
        <a className="nav-page nav-faq" href={ROUTES.faq} {...here("faq")}>
          FAQs
        </a>
      </nav>
      <nav className="nav-links" aria-label="Account">
        <a className="pill ghost nav-login" href={loginHref}>
          <span>Log in</span>
        </a>
        <a className="pill nav-cta" href={inviteHref}>
          <span>Get an Invite</span>
          <Arrow />
        </a>
        {/* eslint-disable-next-line no-restricted-syntax -- the marketing site's own nav control, styled by mobile.css */}
        <button
          type="button"
          className="nav-menu-btn"
          aria-label="Menu"
          aria-haspopup="dialog"
          aria-expanded={menuOpen}
          aria-controls="zv-nav-sheet"
          onClick={() => setMenuOpen(true)}
        >
          <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
            <path d="M4 7h16M4 12h16M4 17h10" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
          </svg>
        </button>
      </nav>
      <dialog
        ref={sheet}
        id="zv-nav-sheet"
        className="nav-sheet"
        aria-label="Menu"
        onClose={() => setMenuOpen(false)}
        onClick={(e) => {
          // a tap on the backdrop (the dialog box itself, outside its panel) closes it
          if (e.target === e.currentTarget) setMenuOpen(false);
        }}
      >
        <div className="nav-sheet-panel">
          <div className="nav-sheet-head">
            {/* eslint-disable-next-line @next/next/no-img-element -- same logo as the bar */}
            <img src="/zoovi/zoovi-logo.png" alt="Zoovi" width={1063} height={365} />
            {/* eslint-disable-next-line no-restricted-syntax -- the marketing site's own nav control, styled by mobile.css */}
            <button type="button" className="nav-sheet-close" aria-label="Close menu" onClick={() => setMenuOpen(false)}>
              <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
                <path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
              </svg>
            </button>
          </div>
          <nav aria-label="Pages">
            <ul className="nav-sheet-links">
              {menuLinks.map((l) => (
                <li key={l.page}>
                  <a href={l.href} onClick={l.onClick} {...here(l.page)}>
                    {l.label}
                    <Arrow />
                  </a>
                </li>
              ))}
            </ul>
          </nav>
          <div className="nav-sheet-ctas">
            <a className="pill" href={inviteHref}>
              <span>Get an Invite</span>
              <Arrow />
            </a>
            <a className="pill ghost" href={loginHref}>
              <span>Log in</span>
            </a>
          </div>
        </div>
      </dialog>
    </header>
  );
}
