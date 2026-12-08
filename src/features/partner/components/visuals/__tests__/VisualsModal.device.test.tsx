import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen, fireEvent, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { server } from "@/test/msw/server";
import { makeCrop, visualsFixture, SYNTHETIC_SOURCE } from "@/test/msw/handlers/visuals";
import type { Subject } from "@/features/partner/store/usePartnerStore";
import type { DevicePictureItem } from "@/features/partner/types/sources";

vi.mock("framer-motion", async () => (await import("./framerPassthrough")).framerPassthrough());

import { VisualsModal } from "../VisualsModal";

const row = {
  id: SYNTHETIC_SOURCE, source_id: SYNTHETIC_SOURCE, title: "SYNTHETIC chapter", book_title: "SYNTHETIC Book", chapter_ordinal: 1,
  subject: "Mathematics", grade: 6, board: "CBSE", publisher: "synthetic_press", state: "ready", detail: null,
} as unknown as Subject; // prettier-ignore

/** SYNTHETIC device review: vis-1 not marked readable, vis-2 already on the device; `marked` flips vis-1 to being made. */
let marked = false;
function deviceItems(): DevicePictureItem[] {
  return [
    { candidate_id: "vis-1", origin: "textbook_crop", title: "SYNTHETIC shape 1", status: marked ? "waiting" : "not_marked", problems: [] },
    { candidate_id: "vis-2", origin: "textbook_crop", title: "SYNTHETIC shape 2", status: "ready", problems: [] },
  ];
}

beforeEach(() => {
  marked = false;
  localStorage.setItem("gened_auth_token", "token-synthetic");
  visualsFixture.reset(() => [makeCrop({ state: "accepted" }), makeCrop({ state: "accepted" })]);
  server.use(
    http.get("*/v1/sources/:id/device-review", () =>
      HttpResponse.json([
        {
          profile: "gened-p4-touch-v1", ready: null,
          questions: { total: 0, compatible: 0, accepted: 0, accepted_compatible: 0, length_only: 0, refusals: {} },
          steps: [],
          pictures: { total: 2, ready: 1, refused: 0, waiting: 0, not_marked: 1, problems: {}, items: deviceItems() },
        },
      ]),
    ),
    http.post("*/v1/visuals/candidates/:id/device-readable", () => {
      marked = true;
      return new HttpResponse(null, { status: 204 });
    }),
  ); // prettier-ignore
});

describe("VisualsModal — the Zoovi device", () => {
  it("names the accepted pictures that won't show on the device, after the ones that will", async () => {
    render(<VisualsModal subject={row} onClose={vi.fn()} onChanged={vi.fn()} />);
    expect(await screen.findByText(/1 accepted picture won't show on the Zoovi device yet/)).toBeTruthy();

    fireEvent.click(screen.getByRole("tab", { name: /accepted/i }));
    const divider = await screen.findByText(/Needs a fix for the device · 1/);
    const cards = screen.getAllByRole("button", { name: /^Open SYNTHETIC shape/ });
    // The picture on the device comes first; the one to fix sits after the divider.
    expect(cards.map((c) => c.getAttribute("aria-label"))).toEqual(["Open SYNTHETIC shape 2", "Open SYNTHETIC shape 1"]);
    expect(divider.compareDocumentPosition(cards[1]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(within(cards[0]).getByText("On the device")).toBeTruthy();
    expect(within(cards[1]).getByText("Check for the device")).toBeTruthy();
  });

  it("walks through the fixes: mark it readable, and the run says it's done", async () => {
    render(<VisualsModal subject={row} onClose={vi.fn()} onChanged={vi.fn()} />);
    fireEvent.click(await screen.findByRole("button", { name: "Fix it" }));

    expect(await screen.findByText("Device fix 1 of 1")).toBeTruthy();
    fireEvent.click(await screen.findByRole("button", { name: /Readable on the device/ }));

    // Once marked, the device makes it by itself: the run says so and offers to finish.
    fireEvent.click(await screen.findByRole("button", { name: "Finish" }));
    await waitFor(() =>
      expect(screen.getByText(/Every accepted picture is on the Zoovi device, or being made for it/)).toBeTruthy(),
    );
    expect(screen.queryByRole("button", { name: "Fix it" })).toBeNull();
  });
});
