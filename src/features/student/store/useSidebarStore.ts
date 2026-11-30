import { useSyncExternalStore } from "react";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

/** Below this width the sidebar is a slide-over drawer (matches Tailwind's `md`). */
export const MOBILE_MAX = 768;
/** At or above this width the sidebar opens by itself, until the student opens/closes it. */
export const AUTO_OPEN_MIN = 1024;

const MOBILE_QUERY = `(max-width: ${MOBILE_MAX - 1}px)`;

const isMobileNow = () => typeof window !== "undefined" && window.matchMedia(MOBILE_QUERY).matches;

function subscribeMobile(onChange: () => void) {
  const mq = window.matchMedia(MOBILE_QUERY);
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
}

/** Whether the student sidebar is in drawer (phone) mode. The one source for that breakpoint. */
export function useIsMobile(): boolean {
  return useSyncExternalStore(subscribeMobile, isMobileNow, () => false);
}

interface SidebarState {
  sidebarOpen: boolean;
  /** true once the student has explicitly opened/closed the sidebar — after
   *  that, window-resize/mount checks must stop overriding their choice. */
  userSet: boolean;
  setSidebarOpen: (open: boolean) => void;
  /** Width-based auto collapse/expand; no-ops once the user has toggled manually. */
  applyResponsive: (open: boolean) => void;
}

const initialOpen = typeof window !== "undefined" ? window.innerWidth >= AUTO_OPEN_MIN : true;

/** The student's open/closed choice is kept for the browser tab (sessionStorage), so it survives a full page load.
 *  Only a choice the student made is kept; until then the width decides. On a phone an open drawer is never
 *  restored: it would cover the page the moment it loads. */
export const useSidebarStore = create<SidebarState>()(
  persist(
    (set, get) => ({
      sidebarOpen: initialOpen,
      userSet: false,
      setSidebarOpen: (open) => set({ sidebarOpen: open, userSet: true }),
      applyResponsive: (open) => {
        if (!get().userSet) set({ sidebarOpen: open });
      },
    }),
    {
      name: "gened-student-sidebar",
      storage: createJSONStorage(() => sessionStorage),
      partialize: (s) => (s.userSet ? { sidebarOpen: s.sidebarOpen, userSet: true } : {}),
      merge: (persisted, current) => {
        const saved = (persisted ?? {}) as Partial<SidebarState>;
        if (saved.sidebarOpen && isMobileNow()) return { ...current, ...saved, sidebarOpen: false };
        return { ...current, ...saved };
      },
    },
  ),
);
