import { create } from "zustand";

/**
 * "You're Pro!": raised once a payment is verified (useRazorpay), wherever the upgrade started (the sidebar's Go Pro
 * card, the daily-limit banner), and shown by ProCelebration in the student layout. The card that started it is gone
 * by then (the plan is PRO), so the moment can't live there.
 */
interface ProCelebrationState {
  open: boolean;
  /** When Pro runs until, as the payment returned it. */
  expiresAt: string | null;
  show: (expiresAt: string | null) => void;
  close: () => void;
}

export const useProCelebration = create<ProCelebrationState>((set) => ({
  open: false,
  expiresAt: null,
  show: (expiresAt) => set({ open: true, expiresAt }),
  close: () => set({ open: false }),
}));
