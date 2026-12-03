import type { ReactNode } from "react";
import Link from "next/link";

import { ZooviLogo } from "@/components/shared/ZooviLogo";
import type { AuthScene } from "../authArt";
import { BackButton } from "./BackButton";
import { SceneArt } from "./SceneArt";

interface AuthLayoutProps {
  /** The page's h1. Wrap one word in <mark className="zv-mark"> for the lime highlighter. */
  title: ReactNode;
  /** One or two sentences under the headline. */
  lead: ReactNode;
  /**
   * The page's scene from authArt.ts: a wide paper-and-ink render that stands directly on the headline (it plays its
   * move once, then rests). Decorative: hidden from assistive tech.
   */
  art?: AuthScene;
  /** The top bar's right-hand link, e.g. "New to Zoovi? Get an invite". */
  aside?: ReactNode;
  /**
   * Where the back button (far left, before the logo, on every page) goes when there is no Zoovi page to go back to,
   * i.e. you landed here directly. Default: Zoovi home. See BackButton.
   */
  back?: string;
  /** Form column width: `sm` for login and password pages, `md` for the longer invite forms. */
  width?: "sm" | "md";
  children: ReactNode;
}

const LOGO_HEIGHT = 30;

const FORM_WIDTH = { sm: "lg:max-w-[460px]", md: "lg:max-w-[640px]" } as const;

/**
 * Desktop: on short forms (`sm`: login, password pages) the story and the form are centred on each other; on long
 * ones (`md`: the invites) the story starts at the top and stays in view (sticky) while the form scrolls.
 */
const STORY = {
  // `form`: the card a little below true centre (the scene's open sky above makes a centred card look high), with
  // the copyright line hung under it rather than counted in the centring.
  sm: { section: "lg:self-center", form: "lg:self-center lg:translate-y-6", note: "lg:absolute lg:top-full lg:left-0" },
  md: { section: "lg:sticky lg:top-10 lg:pt-4", form: "", note: "" },
} as const;

/**
 * The shared frame for every sign-in, password and invite page.
 *
 * Paper canvas and a story column beside the form. The story is one block, read top to bottom: the page's scene,
 * standing directly on the Fredoka headline (one word on the lime highlighter, the same lime as
 * the scene) and the lead. The scene spans the text column and reads left to right, starting where the text starts
 * and arriving next to the form, and its shadow falls on the page's own paper, so scene and text sit as one piece.
 * No fixed heights: the page scrolls like any other, so a long form with every error showing is never clipped.
 */
export function AuthLayout({ title, lead, art, aside, back = "/", width = "sm", children }: AuthLayoutProps) {
  return (
    <div className="relative isolate min-h-dvh overflow-x-clip bg-canvas text-ink">
      {/* Backdrop: a faint dot grid that fades towards the edges, and a pale lime wash in the far corner (globals.css). */}
      <div aria-hidden="true" className="zv-auth-bg" />
      {/* The scene is the page's main picture: start fetching its move with the HTML, not after the scripts run (React
          hoists this into <head>). Its first frame is an <img> in the HTML already. */}
      {art ? <link rel="preload" as="image" href={art.sprite.src} /> : null}
      <header className="relative mx-auto flex h-16 w-full max-w-[1200px] items-center justify-between gap-4 px-4 sm:px-8 lg:h-20">
        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
          <BackButton fallback={back} logoHeight={LOGO_HEIGHT} />
          <Link
            href="/"
            aria-label="Zoovi home"
            className="shrink-0 rounded-md transition-opacity hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ink"
          >
            <ZooviLogo height={LOGO_HEIGHT} priority />
          </Link>
        </div>
        {aside ? <div className="flex items-center gap-3">{aside}</div> : null}
      </header>

      <main className="relative mx-auto grid w-full max-w-[1200px] grid-cols-[minmax(0,1fr)] gap-6 px-4 pb-12 pt-2 sm:px-8 lg:min-h-[calc(100dvh-5rem)] lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:content-center lg:items-start lg:gap-16 lg:pb-20 lg:pt-6">
        <section aria-labelledby="auth-title" className={STORY[width].section}>
          <div>
            {art ? (
              // Full text-column width, its left edge on the text's left edge. Capped so it stays under about a third
              // of a short laptop screen's height and the headline and lead still fit beside the form.
              <div className="mb-3 w-full max-w-[min(520px,66dvh)]">
                <SceneArt art={art} />
              </div>
            ) : null}
          </div>
          <div>
            <h1
              id="auth-title"
              className="max-w-[14ch] text-balance text-[clamp(2.1rem,5vw,3.75rem)] leading-[1.05] tracking-[-0.01em] text-ink"
            >
              {title}
            </h1>
            <p className="mt-3 max-w-md text-base leading-relaxed text-ink-mid sm:text-lg lg:mt-4">{lead}</p>
          </div>
        </section>

        <div className={`relative w-full min-w-0 lg:justify-self-end ${FORM_WIDTH[width]} ${STORY[width].form}`}>
          <div className="rounded-[var(--radius-card)] border border-border bg-paper p-5 sm:p-8">{children}</div>
          <p className={`mt-6 text-center text-xs text-muted lg:text-left ${STORY[width].note}`}>
            &copy; {new Date().getFullYear()} GenEd. All rights reserved.
          </p>
        </div>
      </main>
    </div>
  );
}

/**
 * The top bar's prompt and its action, as the marketing site's pill (its top-right corner folds over in lime on
 * hover, the arrow nudges forward): e.g. <AuthAside prompt="New to Zoovi?" href="/get-an-invite" solid>Get an
 * invite</AuthAside>.
 *
 * `solid` (ink) for the page's one way in from elsewhere, like an invite from the login page; the default outline
 * for a way back (log in) that shouldn't compete with the form. The prompt is a quiet lead-in, from `sm` up.
 */
export function AuthAside({
  prompt,
  href,
  solid = false,
  children,
}: {
  prompt: string;
  href: string;
  solid?: boolean;
  children: ReactNode;
}) {
  return (
    <>
      <span className="hidden text-sm text-ink-mid sm:inline">{prompt}</span>
      <Link href={href} className={`zv-pill ${solid ? "" : "zv-pill--outline"}`}>
        {children}
      </Link>
    </>
  );
}
