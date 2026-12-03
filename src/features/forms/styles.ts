// Class strings for links styled as actions. Kept out of fields.tsx ("use client") so server components such as
// SignupPaused can import them as plain strings rather than client references.

/** A Next <Link> (or <a>) styled as the primary Button, for navigation that looks like an action. */
export const PRIMARY_LINK =
  "inline-flex h-12 w-full items-center justify-center rounded-[var(--radius-control)] bg-primary px-6 text-base font-bold text-white transition-colors hover:bg-[var(--primary-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink";
/** A Next <Link> styled as the outline Button. */
export const SECONDARY_LINK =
  "inline-flex h-12 w-full items-center justify-center rounded-[var(--radius-control)] border border-muted/80 px-6 text-base font-bold text-ink transition-colors hover:border-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink";
/** The quiet text link used under forms. */
export const TEXT_LINK =
  "rounded-sm font-bold text-ink underline decoration-accent decoration-2 underline-offset-4 hover:decoration-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink";
