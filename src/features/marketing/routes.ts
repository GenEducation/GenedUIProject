/** The Zoovi marketing pages. */
export type SitePage = "home" | "parents" | "educators" | "about" | "faq" | "whitePaper";

export const ROUTES: Record<SitePage, string> = {
  home: "/",
  parents: "/for-parents",
  educators: "/for-educators",
  about: "/about",
  faq: "/faq",
  whitePaper: "/white-paper",
};

/** The white paper's full PDF (public/zoovi/white-paper), offered as a download on /white-paper. */
export const WHITE_PAPER_PDF_HREF = "/zoovi/white-paper/how-ai-should-enter-the-classroom.pdf";

/** Where every "Get an Invite" goes: the invite form (src/app/get-an-invite). */
export const INVITE_HREF = "/get-an-invite";
/** Where the educator "Get an Invite" and "Register for the Educator Programme" go (src/app/get-an-invite/educators). */
export const EDUCATOR_INVITE_HREF = "/get-an-invite/educators";

/** Where "Contact" and every "Talk to Us" go. */
export const CONTACT_EMAIL = "info@gened.ai";
/** Opens a new email to CONTACT_EMAIL in the visitor's own mail app. */
export const CONTACT_HREF = `mailto:${CONTACT_EMAIL}`;

/**
 * The nav's Home link takes the visitor home without replaying the Zoovi loader (the logo still plays it). It leaves
 * this one-time flag for the home page, which reads and clears it (engine/run-home.js).
 */
export const SKIP_INTRO_KEY = "zoovi-skip-intro";
