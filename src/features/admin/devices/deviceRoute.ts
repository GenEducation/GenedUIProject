/**
 * The device detail route, `/admin/devices/<key>`.
 *
 * The new backend has one fleet and one key per unit (`FleetRow.key`): a
 * registry id, `lab:<id>` or `personal:<id>`. Its detail route also resolves a
 * serial, a `DEV-` key, a reported id or a lab hardware id, so a key pasted
 * from a ticket works as a URL too. Nothing here interprets the key.
 */

/** The detail page for a fleet row. Keys can carry a colon, so they are encoded. */
export function deviceHref(key: string): string {
  return `/admin/devices/${encodeURIComponent(key)}`;
}

/**
 * The key in a detail path's segment. A typed URL can hold a malformed escape
 * (`%E0`), which `decodeURIComponent` throws on: the raw segment is used then,
 * and the server says whether it names a unit.
 */
export function deviceKeyFromSegment(segment: string): string {
  try {
    return decodeURIComponent(segment ?? "").trim();
  } catch {
    return (segment ?? "").trim();
  }
}
