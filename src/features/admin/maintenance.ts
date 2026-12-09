import { readsNewBackend } from "./adminApiRouting";

/**
 * Admin screens that are temporarily out of service.
 *
 * The wake-word models and the old agent catalogue are not being migrated to
 * the new backend. Rather than leave them pointing at routes nobody is
 * maintaining, their nav entries stay visible but open a notice instead of
 * navigating, and the screens themselves are unreachable, including by typed
 * URL, by browser history, and by in-app pushes.
 *
 * The device fleet is gated the same way until the `devices` routing group is
 * switched on (`NEXT_PUBLIC_ADMIN_BACKEND_GROUPS`). Its screens are built on the
 * new backend's contract only, so with the group off there is nothing they
 * could call: switching the group on is what opens them, and switching it off
 * again puts them back under maintenance.
 *
 * This module is the ONLY place that list lives. `AdminDashboard` reads it
 * twice, once for the sidebar and once for the view switch, and a test
 * asserts the two agree, so a route can never be gated in one and live in the
 * other.
 */

export const MAINTENANCE_ROUTES = [
  "/admin/devices",
  "/admin/agents",
  "/admin/wakeword-models",
] as const;

export type MaintenanceRoute = (typeof MAINTENANCE_ROUTES)[number];

/** The gated screens that open once their routing group is on the new backend. */
const OPENS_WITH_GROUP: Partial<Record<MaintenanceRoute, "devices">> = {
  "/admin/devices": "devices",
};

export const MAINTENANCE_COPY = {
  title: "Under maintenance",
  body:
    "This screen is temporarily unavailable while the admin console moves to the new backend. " +
    "Nothing has been lost — the data is still there, and the screen will come back once the move is done.",
} as const;

function gated(route: MaintenanceRoute): boolean {
  const group = OPENS_WITH_GROUP[route];
  return group ? !readsNewBackend(group) : true;
}

/**
 * Is this path one of the gated screens, or something underneath one?
 *
 * Segment-aware on purpose: `/admin/devices/DEV-1` is the device detail route
 * and must be gated with its parent, while `/admin/devices-archive` — should
 * anyone ever add it — is a different screen and must not be. A bare
 * `startsWith` would get the second one wrong.
 */
export function isMaintenanceRoute(pathname: string): boolean {
  return MAINTENANCE_ROUTES.some(
    (route) => gated(route) && (pathname === route || pathname.startsWith(`${route}/`)),
  );
}
