import { useLoaderStore } from "@/stores/useLoaderStore";
import { LOADER_RESUME_KEY } from "./loaderResume";

export { LOADER_RESUME_KEY };

/**
 * Logging out plays the same study-deck loader as signing in. The page still
 * reloads to "/" (so no signed-in state survives in memory), so the loader is
 * carried across the reload:
 *
 *  1. a cover matching the loader background is painted over the current page;
 *  2. a session flag is set and the browser navigates;
 *  3. an inline script in the root layout sees the flag and paints a plain
 *     canvas cover before anything else, so the home page never flashes;
 *  4. GlobalLoader picks the flag up (resumeLoaderAfterReload), starts the
 *     deck once, and finishes once the home page's visuals have loaded and the
 *     deck has shown its short minimum sequence.
 */
// One short task boundary gives the browser time to paint the cover before the
// hard navigation. The animated deck deliberately starts only after reload.
const LEAVE_AFTER_MS = 80;

export function leaveWithLoader(to: string, beforeLeave?: () => void): void {
  try {
    sessionStorage.setItem(LOADER_RESUME_KEY, "logout");
  } catch {
    // Storage blocked: navigation still proceeds under the in-page cover.
  }
  document.documentElement.setAttribute("data-loader-resume", "");
  setTimeout(() => {
    beforeLeave?.();
    window.location.href = to;
  }, LEAVE_AFTER_MS);
}

/**
 * Called once by GlobalLoader on mount: if a logout is mid-flight, start the
 * deck and report that it did (the caller then waits for the page's visuals).
 */
export function resumeLoaderAfterReload(): boolean {
  let flagged = false;
  try {
    flagged = sessionStorage.getItem(LOADER_RESUME_KEY) !== null;
    sessionStorage.removeItem(LOADER_RESUME_KEY);
  } catch {
    // ignore
  }
  if (flagged) useLoaderStore.getState().startLoading({ reason: "logout" });
  return flagged;
}

/** Lifts the pre-hydration cover once the real loader is on screen. */
export function clearResumeCover(): void {
  document.documentElement.removeAttribute("data-loader-resume");
}
