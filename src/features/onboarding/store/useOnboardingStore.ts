import { create } from "zustand";
import { persist } from "zustand/middleware";

/** What this device remembers about one student's onboarding. Everything else comes from the server. */
export interface OnboardingFacts {
  /** The tutor step was finished (a voice chosen, or the catalogue was unavailable and they went on). */
  voiceConfirmed?: boolean;
  /** Onboarding is under way on this device: when it ends, the arrival screen is owed. */
  inProgress?: boolean;
  /** Page hints already closed, by id (see hints/pageHints.ts). */
  hintsSeen?: string[];
}

interface OnboardingState {
  users: Record<string, OnboardingFacts>;
  /** This tab has passed the welcome screen (not kept: a reload greets them again, which is harmless). */
  welcomed: boolean;

  setWelcomed: () => void;
  confirmVoice: (userId: string) => void;
  markInProgress: (userId: string) => void;
  finishArrival: (userId: string) => void;
  dismissHint: (userId: string, hintId: string) => void;
  resetHints: (userId: string) => void;
}

const patch = (state: OnboardingState, userId: string, next: Partial<OnboardingFacts>) => ({
  users: { ...state.users, [userId]: { ...state.users[userId], ...next } },
});

/**
 * Onboarding's device-side memory, per student (the old `gened_new_user` flag wasn't tied to anyone). The step a
 * student is on is never stored: `useOnboardingStep` works it out from the profile, the placement status and these
 * facts, so the server stays the source of truth for name and placement.
 */
export const useOnboardingStore = create<OnboardingState>()(
  persist(
    (set) => ({
      users: {},
      welcomed: false,
      setWelcomed: () => set({ welcomed: true }),
      confirmVoice: (userId) => set((s) => patch(s, userId, { voiceConfirmed: true })),
      markInProgress: (userId) => set((s) => (s.users[userId]?.inProgress ? s : patch(s, userId, { inProgress: true }))),
      finishArrival: (userId) => set((s) => patch(s, userId, { inProgress: false })),
      dismissHint: (userId, hintId) =>
        set((s) => {
          const seen = s.users[userId]?.hintsSeen ?? [];
          return seen.includes(hintId) ? s : patch(s, userId, { hintsSeen: [...seen, hintId] });
        }),
      resetHints: (userId) => set((s) => patch(s, userId, { hintsSeen: [] })),
    }),
    {
      name: "zoovi_onboarding",
      partialize: (s) => ({ users: s.users }),
    },
  ),
);
