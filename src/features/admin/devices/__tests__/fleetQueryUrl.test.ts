import { describe, it, expect, beforeEach } from "vitest";
import { lastFleetHref, queryFromSearch, rememberFleetSearch, searchFromQuery } from "../fleetQueryUrl";

describe("fleetQueryUrl", () => {
  beforeEach(() => sessionStorage.clear());

  it("leaves the defaults out, so the unfiltered list is a bare URL", () => {
    expect(searchFromQuery({ sort: "attention", page: 1, page_size: 25 })).toBe("");
  });

  it("round-trips every filter the toolbar sets", () => {
    const query = {
      q: "Bench 3",
      mode: "LAB" as const,
      connectivity: "OFFLINE" as const,
      health: "NEEDS_SERVICE" as const,
      freshness: "STALE" as const,
      verdict: "FAIL",
      firmware: "0.6.1+synth02",
      update_result: "rolled_back" as const,
      needs_attention: true,
      include_revoked: true,
      sort: "last_seen" as const,
      page: 3,
      page_size: 25,
    };
    expect(queryFromSearch(searchFromQuery(query), 25)).toEqual(query);
  });

  it("ignores values the toolbar could not have set", () => {
    expect(queryFromSearch("?mode=EVERYTHING&connectivity=online&sort=random&page=-2&needs_attention=yes&x=1", 25)).toEqual({
      sort: "attention",
      page: 1,
      page_size: 25,
    });
  });

  it("returns to the list as it was last left in this tab", () => {
    expect(lastFleetHref()).toBe("/admin/devices");
    rememberFleetSearch("?connectivity=OFFLINE&page=2");
    expect(lastFleetHref()).toBe("/admin/devices?connectivity=OFFLINE&page=2");
    rememberFleetSearch("");
    expect(lastFleetHref()).toBe("/admin/devices");
  });
});
