import type { MomentArtSrc } from "@/features/student/theme/momentArt";
import { ONBOARD_GATE_ART, ONBOARD_LEVEL_ART, ONBOARD_SUMMIT_ART, PROFILE_START_ART, ONBOARD_GREET_ART } from "@/features/student/theme/momentArt";

/** The paper moment on each trail stop (scripts/render-student-moments.py: onboard-gate, -greet, -summit). */
export const ONBOARDING_ART: { welcome: MomentArtSrc; name: MomentArtSrc; tutor: MomentArtSrc | null; arrival: MomentArtSrc } = {
  welcome: ONBOARD_GATE_ART,
  name: PROFILE_START_ART,
  tutor: ONBOARD_GREET_ART,
  arrival: ONBOARD_SUMMIT_ART,
};

/** The level map's nodes: one small paper island per stop, all on the same base and camera (onboard-level-*). */
export const LEVEL_ART: Record<"welcome" | "name" | "tutor" | "placement" | "arrival", string> = {
  welcome: ONBOARD_LEVEL_ART.welcome.src,
  name: ONBOARD_LEVEL_ART.name.src,
  tutor: ONBOARD_LEVEL_ART.tutor.src,
  placement: ONBOARD_LEVEL_ART.test.src,
  arrival: ONBOARD_LEVEL_ART.ready.src,
};
