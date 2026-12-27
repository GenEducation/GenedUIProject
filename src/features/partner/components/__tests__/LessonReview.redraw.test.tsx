import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { server } from "@/test/msw/server";
import { makeSource, sourcesFixture } from "@/test/msw/handlers/sources";
import { makeVisual, visualsFixture } from "@/test/msw/handlers/visuals";
import { lessonServer } from "@/app/dev/partner-ingestion/lessonFixture";
import { usePartnerStore } from "@/features/partner/store/usePartnerStore";
import type { VisualDecisionIn, VisualRegenerateIn } from "@/features/partner/types/visuals";
import { LESSON_REDRAW_POLL_MS } from "@/features/partner/hooks/useLessonPictures";
import { REDRAW_POLL_MS } from "@/features/partner/hooks/useRedrawSummary";

vi.mock("framer-motion", async () =>
  (await import("../visuals/__tests__/framerPassthrough")).framerPassthrough(),
);
vi.mock("../IngestedPdfViewer", () => ({ IngestedPdfViewer: () => null }));

import { SubjectRegistry } from "../SubjectRegistry";

const ID = "synthetic-lesson";
const TITLE = "SYNTHETIC lesson";
const STEP_1 = "What causes day and night?";
const STEP_2 = "Day and night with a globe";

let accepted: string[] = [];
let sent: { id: string; action: string; body: VisualDecisionIn & VisualRegenerateIn }[] = [];

/** The chapter's list, with its lesson and a picture in each of its first two steps. */
function show(start: "ready" | "live" = "ready") {
  const lesson = lessonServer(ID, start, 0);
  sourcesFixture.reset(() => [
    makeSource({
      source_id: ID,
      state: "ready",
      chapter: { ordinal: 1, title: TITLE, first_pdf_page: 1, last_pdf_page: 2 },
      partner_status: start === "ready" ? "ready_for_review" : "published",
      partner_state: start === "ready" ? "ready_to_publish" : "live",
      partner_actions: start === "ready" ? ["publish"] : [],
    }),
  ]);
  visualsFixture.reset(() => [
    makeVisual({ id: "torch", source_id: ID, title: "SYNTHETIC torch", node_title: STEP_1 }),
    makeVisual({ id: "globe", source_id: ID, title: "SYNTHETIC globe", node_title: STEP_2 }),
  ]);
  server.use(
    http.all(`*/v1/sources/${ID}/*`, async ({ request }) => {
      const text = await request.text();
      const got = lesson.answer(new URL(request.url).pathname, request.method, request.headers, text ? JSON.parse(text) : null);
      return got ? HttpResponse.json(got[1] as object, { status: got[0] }) : undefined;
    }),
    http.post("*/v1/visuals/decisions/accept-all", async ({ request }) => {
      const body = (await request.json()) as { items: { id: string }[] };
      accepted.push(...body.items.map((i) => i.id));
      return HttpResponse.json({ accepted, skipped: [], conflicts: [] });
    }),
    http.post("*/v1/visuals/candidates/:id/:action", async ({ params, request }) => {
      sent.push({ id: String(params.id), action: String(params.action), body: (await request.clone().json()) as VisualDecisionIn & VisualRegenerateIn });
      return undefined;
    }),
  );
  render(<SubjectRegistry onUploadClick={vi.fn()} />);
  return userEvent.setup();
}

type User = ReturnType<typeof userEvent.setup>;
type Dialog = ReturnType<typeof within>;

const open = async (user: User, name = "Review"): Promise<Dialog> => {
  await user.click(await screen.findByRole("button", { name }));
  const dialog = await screen.findByRole("dialog", { name: `Lesson: ${TITLE}` });
  await within(dialog).findByRole("heading", { name: STEP_1 });
  return within(dialog);
};
const askRedraw = async (user: User, dialog: Dialog, title = "SYNTHETIC torch", note = "Show the Sun") => {
  await user.click(dialog.getByRole("button", { name: `Redraw picture: ${title}` }));
  await user.click(dialog.getByRole("button", { name: "Too busy" }));
  if (note) await user.type(dialog.getByRole("textbox", { name: /Note/ }), note);
  await user.click(dialog.getByRole("button", { name: "Redraw it" }));
};
const finish = async (user: User, dialog: Dialog) => {
  while (dialog.queryByRole("button", { name: "Next" })) await user.click(dialog.getByRole("button", { name: "Next" }));
};
const wait = (ms = LESSON_REDRAW_POLL_MS) => act(() => vi.advanceTimersByTimeAsync(ms));

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  localStorage.clear();
  accepted = [];
  sent = [];
  usePartnerStore.setState({ subjects: [], subjectFilters: {}, subjectPagination: { total_count: 0, limit: 20, offset: 0 } });
});
afterEach(() => {
  vi.useRealTimers();
});

describe("redrawing a picture from the lesson", () => {
  it("asks with the reasons and note, says it is drawing, and shows the new picture in the same step", async () => {
    const user = show();
    const dialog = await open(user);
    await askRedraw(user, dialog);
    expect(await dialog.findByText("Drawing a new picture…")).toBeInTheDocument();
    expect(sent).toEqual([
      {
        id: "torch",
        action: "decision",
        body: { content_hash: "hash-torch", decision: "reject", reason_codes: ["cluttered"], note: "Show the Sun", regenerate: true },
      },
    ]);
    expect(dialog.queryByRole("button", { name: "Leave out picture: SYNTHETIC torch" })).toBeNull();

    const next = visualsFixture.get(visualsFixture.finishRedraw("torch")!)!;
    await wait();
    expect(await dialog.findByRole("button", { name: `Redraw picture: ${next.title}` })).toBeInTheDocument();
    expect(dialog.queryByText("Drawing a new picture…")).toBeNull();
    expect(dialog.getByText("New picture")).toBeInTheDocument();
  });

  it("needs a reason before anything is sent, and Cancel sends nothing", async () => {
    const user = show();
    const dialog = await open(user);
    await user.click(dialog.getByRole("button", { name: "Redraw picture: SYNTHETIC torch" }));
    expect(dialog.getByRole("button", { name: "Redraw it" })).toBeDisabled();
    await user.click(dialog.getByRole("button", { name: "Cancel" }));
    expect(dialog.getByRole("button", { name: "Redraw picture: SYNTHETIC torch" })).toBeInTheDocument();
    expect(sent).toEqual([]);
  });

  it("is still drawing when the lesson is opened again", async () => {
    const user = show();
    let dialog = await open(user);
    await askRedraw(user, dialog);
    await dialog.findByText("Drawing a new picture…");
    await user.click(dialog.getByRole("button", { name: "Close" }));
    dialog = await open(user);
    expect(await dialog.findByText("Drawing a new picture…")).toBeInTheDocument();
  });

  it("says when it could not be drawn, and tries again with what was asked before", async () => {
    const user = show();
    const dialog = await open(user);
    await askRedraw(user, dialog);
    await dialog.findByText("Drawing a new picture…");
    visualsFixture.finishRedraw("torch", "failed");
    await wait();
    expect(await dialog.findByText(/It couldn't be drawn/)).toBeInTheDocument();
    await user.click(dialog.getByRole("button", { name: "Try again: SYNTHETIC torch" }));
    expect(await dialog.findByDisplayValue("Show the Sun")).toBeInTheDocument();
    await user.click(dialog.getByRole("button", { name: "Redraw it" }));
    expect(await dialog.findByText("Drawing a new picture…")).toBeInTheDocument();
    expect(sent.at(-1)).toEqual({ id: "torch", action: "regenerate", body: { reason_codes: ["cluttered"], note: "Show the Sun" } });
  });

  it("keeps what was typed when the picture changed meanwhile, and names the version now shown", async () => {
    const user = show();
    const dialog = await open(user);
    visualsFixture.set({ ...visualsFixture.get("torch")!, content_hash: "hash-newer" });
    await askRedraw(user, dialog);
    expect(await dialog.findByRole("alert")).toHaveTextContent("This visual changed since you opened it.");
    expect(dialog.getByDisplayValue("Show the Sun")).toBeInTheDocument();
    await user.click(dialog.getByRole("button", { name: "Redraw it" }));
    expect(await dialog.findByText("Drawing a new picture…")).toBeInTheDocument();
    expect(sent.at(-1)!.body.content_hash).toBe("hash-newer");
  });

  it("is not offered for a picture left out", async () => {
    const user = show();
    const dialog = await open(user);
    await user.click(dialog.getByRole("button", { name: "Leave out picture: SYNTHETIC torch" }));
    expect(dialog.queryByRole("button", { name: "Redraw picture: SYNTHETIC torch" })).toBeNull();
  });

  it("is not offered in a lesson that is already live", async () => {
    const user = show("live");
    const dialog = await open(user, "Open lesson");
    expect(dialog.getByRole("button", { name: "Leave out picture: SYNTHETIC torch" })).toBeInTheDocument();
    expect(dialog.queryByRole("button", { name: "Redraw picture: SYNTHETIC torch" })).toBeNull();
  });
});

describe("publishing with a redraw", () => {
  it("says a picture is still being drawn, and publishes without it", async () => {
    const user = show();
    const dialog = await open(user);
    await askRedraw(user, dialog);
    await dialog.findByText("Drawing a new picture…");
    await finish(user, dialog);
    expect(dialog.getByText(/1 picture is still being drawn/)).toBeInTheDocument();
    await user.click(dialog.getByRole("button", { name: "Publish to students" }));
    await dialog.findByText("It's live");
    expect(accepted).toEqual(["globe"]);
  });

  it("points to a new picture nobody has looked at yet", async () => {
    const user = show();
    const dialog = await open(user);
    await askRedraw(user, dialog);
    await dialog.findByText("Drawing a new picture…");
    await finish(user, dialog);
    const id = visualsFixture.finishRedraw("torch")!;
    await wait();
    await user.click(await dialog.findByRole("button", { name: "See the new picture in step 1" }));
    expect(dialog.getByRole("heading", { name: STEP_1 })).toBeInTheDocument();
    await finish(user, dialog);
    expect(dialog.queryByRole("button", { name: /See the new picture/ })).toBeNull();
    await user.click(dialog.getByRole("button", { name: "Publish to students" }));
    await dialog.findByText("It's live");
    expect([...accepted].sort()).toEqual(["globe", id].sort());
  });
});

describe("a redraw that ends after the lesson is closed", () => {
  it("is announced in the list, which opens the lesson and not the old pictures window", async () => {
    const user = show();
    const dialog = await open(user);
    await askRedraw(user, dialog);
    await dialog.findByText("Drawing a new picture…");
    await user.click(dialog.getByRole("button", { name: "Close" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    visualsFixture.finishRedraw("torch");
    await wait(REDRAW_POLL_MS);
    await user.click(await screen.findByRole("button", { name: "Review them" }));
    expect(await screen.findByRole("dialog", { name: `Lesson: ${TITLE}` })).toBeInTheDocument();
  });
});
