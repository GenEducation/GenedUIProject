/**
 * Placement is served by the MVP onboarding service. Against a backend without it (the new gened stack run locally),
 * every student would be held at the placement step, so it can be switched off with NEXT_PUBLIC_PLACEMENT_ENABLED=false.
 * On by default.
 */
export const PLACEMENT_ENABLED = process.env.NEXT_PUBLIC_PLACEMENT_ENABLED !== "false";
