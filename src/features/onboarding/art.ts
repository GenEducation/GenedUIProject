import type { MomentArtSrc } from "@/features/student/theme/momentArt";
import { ONBOARD_GATE_ART, ONBOARD_GREET_ART, ONBOARD_SUMMIT_ART } from "@/features/student/theme/momentArt";

/** The art standing on each step's headline (scripts/render-student-moments.py: onboard-gate, -greet, -summit). */
export const ONBOARDING_ART: { name: MomentArtSrc; tutor: MomentArtSrc; arrival: MomentArtSrc } = {
  name: ONBOARD_GATE_ART,
  tutor: ONBOARD_GREET_ART,
  arrival: ONBOARD_SUMMIT_ART,
};
