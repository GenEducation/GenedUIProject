"use client";

import { useEffect, useState } from "react";
import type { SitePage } from "../routes";
import { initMore } from "../engine/more.js";

type Cleanup = () => void;

// Each page's engine (scroll story, three.js device, frame sequences) is browser-only and heavy, so it is loaded
// after the server-rendered markup is on screen.
const ENGINES: Record<SitePage, () => Promise<Cleanup>> = {
  home: () => import("../engine/run-home.js").then((m) => m.runHome()),
  parents: () => import("../engine/run-parents.js").then((m) => m.runParents()),
  educators: () => import("../engine/run-educators.js").then((m) => m.runEducators()),
  about: () => import("../engine/run-about.js").then((m) => m.runAbout()),
  faq: () => import("../engine/run-faq.js").then((m) => m.runFaq()),
  whitePaper: () => import("../engine/run-white-paper.js").then((m) => m.runWhitePaper()),
};

// Engines take over the whole document (scroll triggers, the page's canvas), so only one runs at a time: a new one
// starts after the previous one has started and been torn down. In development React mounts twice; the first
// mount is unmounted before its turn comes, so it never starts at all.
let queue: Promise<unknown> = Promise.resolve();

// The phone flow (engine/scroll.js FLOW_QUERY): phones, and phones held sideways. Keep the two in step.
const PHONE = "(max-width: 700px), (max-height: 500px) and (pointer: coarse)";

/** Brings a marketing page's server-rendered markup to life, and tears its engine down on unmount. */
export function PageRunner({ page }: { page: SitePage }) {
  // The engines build for one layout (the phone flow, or wider: different poses, frame sets and step lines), so when the
  // window crosses that line the engine is torn down and started again for the other one. Wide, the 3D stage refits
  // itself on resize (engine/deskbot.js). On phones the engine measures the screen and the copy once to place each
  // render (engine/phone-fit.js), so a real change of screen size (another device in DevTools, a fold opening, a
  // rotation) restarts it too; the address bar showing and hiding (a small height change) does not.
  const [layout, setLayout] = useState<"phone" | "wide" | null>(null);
  const [phoneSize, setPhoneSize] = useState("");
  // Read more works from the first tap, not only once the heavy engine below has loaded
  useEffect(() => initMore(), []);
  useEffect(() => {
    const q = matchMedia(PHONE);
    const sync = () => setLayout(q.matches ? "phone" : "wide");
    sync();
    const onChange = () => {
      // a restart shouldn't replay the home intro: start straight on the hero
      const site = document.querySelector<HTMLElement>(".zv-site");
      if (site) site.dataset.intro = "skip";
      sync();
    };
    q.addEventListener("change", onChange);
    return () => q.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    if (layout !== "phone") return;
    let w = innerWidth, h = innerHeight, timer = 0;
    const onResize = () => {
      clearTimeout(timer);
      timer = window.setTimeout(() => {
        if (Math.abs(innerWidth - w) < 2 && Math.abs(innerHeight - h) < 140) return;
        w = innerWidth; h = innerHeight;
        const site = document.querySelector<HTMLElement>(".zv-site");
        if (site) site.dataset.intro = "skip";
        setPhoneSize(`${w}x${h}`);
      }, 300);
    };
    addEventListener("resize", onResize);
    return () => { clearTimeout(timer); removeEventListener("resize", onResize); };
  }, [layout]);

  useEffect(() => {
    if (!layout) return;
    let cleanup: Cleanup | null = null;
    let gone = false;
    queue = queue
      .then(() => (gone ? null : ENGINES[page]()))
      .then((c) => {
        if (!c) return;
        if (gone) c();
        else cleanup = c;
      })
      .catch((err) => console.error(`[zoovi] the ${page} page engine failed to start`, err));
    return () => {
      gone = true;
      cleanup?.();
    };
  }, [page, layout, phoneSize]);
  return null;
}
