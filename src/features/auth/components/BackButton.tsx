"use client";

import type { MouseEvent } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import { wordmarkLetterOffset } from "@/components/shared/ZooviLogo";

/**
 * The top bar's back button, at the far left before the logo (where app bars and checkout flows put "back"): a
 * 24px paper circle with an arrow, centred on the wordmark's letters, inside a 40px tap area. On hover it fills ink
 * and the arrow nudges back, the same motion as the top bar's pill.
 *
 * It is a real back: if you came here from another Zoovi page it returns you there (browser history, scroll and
 * all); if you landed here directly, from a link or a new tab, it goes to `fallback` (e.g. Zoovi home, or the
 * page an invite belongs to). Icon only, so its name and tooltip are simply "Back".
 */
export function BackButton({ fallback, logoHeight }: { fallback: string; logoHeight: number }) {
  const onClick = (event: MouseEvent<HTMLAnchorElement>) => {
    // Let modified clicks (new tab, new window) open the fallback as a normal link.
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
    let cameFromHere = false;
    try {
      cameFromHere = !!document.referrer && new URL(document.referrer).origin === window.location.origin;
    } catch {
      cameFromHere = false;
    }
    if (cameFromHere && window.history.length > 1) {
      event.preventDefault();
      window.history.back();          // Next follows the browser's own back (popstate), scroll position included
    }
  };

  return (
    <Link
      href={fallback}
      onClick={onClick}
      aria-label="Back"
      title="Back"
      // The circle sits on the letters' centre, a few px below the logo image's (the i's dot and air above).
      style={{ marginTop: wordmarkLetterOffset(logoHeight) * 2 }}
      className="group -ml-2 grid h-10 w-10 shrink-0 place-items-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-ink"
    >
      <span className="grid h-6 w-6 place-items-center rounded-full border-[1.5px] border-ink/60 bg-paper text-ink transition-colors duration-200 group-hover:border-ink group-hover:bg-ink group-hover:text-paper">
        <ArrowLeft
          size={14}
          strokeWidth={2.4}
          aria-hidden
          className="transition-transform duration-300 group-hover:-translate-x-0.5 motion-reduce:transition-none motion-reduce:group-hover:translate-x-0"
        />
      </span>
    </Link>
  );
}
