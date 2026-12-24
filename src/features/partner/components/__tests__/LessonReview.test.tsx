import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { server } from "@/test/msw/server";
import { makeSource, sourcesFixture } from "@/test/msw/handlers/sources";
import { makeCrop, visualsFixture } from "@/test/msw/handlers/visuals";
import { lessonServer } from "@/app/dev/partner-ingestion/lessonFixture";
import { usePartnerStore } from "@/features/partner/store/usePartnerStore";
import type { LessonStatus } from "@/features/partner/types/lesson";
import type { ExcludedPages, PartnerScreen, SourceState } from "@/features/partner/types/sources";
import { answerOf, sameHeading, tableRows } from "@/features/partner/utils/lessonReview";

vi.mock("framer-motion", async () =>
  (await import("../visuals/__tests__/framerPassthrough")).framerPassthrough(),
);
vi.mock("../IngestedPdfViewer", () => ({ IngestedPdfViewer: () => null }));

import { SubjectRegistry } from "../SubjectRegistry";

const ID = "synthetic-lesson";
const TITLE = "SYNTHETIC lesson";

/** The list with one chapter, and that chapter's lesson when it has one. */
function show(partner_status: LessonStatus, partner_state: PartnerScreen, lesson?: ReturnType<typeof lessonServer>, state: SourceState = "ready", excluded_pages: ExcludedPages | null = null) {
  sourcesFixture.reset(() => [
    makeSource({
      source_id: ID,
      state,
      has_report: true,
      chapter: { ordinal: 1, title: TITLE, first_pdf_page: 1, last_pdf_page: 2 },
      partner_status,
      excluded_pages,
      partner_state,
      partner_actions: partner_state === "ready_to_publish" ? ["publish"] : [],
    }),
  ]);
  if (lesson)
    server.use(
      http.all(`*/v1/sources/${ID}/*`, async ({ request }) => {
        const text = await request.text();
        const got = lesson.answer(new URL(request.url).pathname, request.method, request.headers, text ? JSON.parse(text) : null);
        return got ? HttpResponse.json(got[1] as object, { status: got[0] }) : undefined;
      }),
    );
  render(<SubjectRegistry onUploadClick={vi.fn()} />);
  return userEvent.setup();
}

const open = async (user: ReturnType<typeof userEvent.setup>, name = "Review") => {
  await user.click(await screen.findByRole("button", { name }));
  const dialog = await screen.findByRole("dialog", { name: `Lesson: ${TITLE}` });
  await within(dialog).findByRole("heading", { name: "What causes day and night?" });
  return within(dialog);
};
const finish = async (user: ReturnType<typeof userEvent.setup>, dialog: ReturnType<typeof within>) => {
  while (dialog.queryByRole("button", { name: "Next" })) await user.click(dialog.getByRole("button", { name: "Next" }));
};

beforeEach(() => {
  localStorage.clear();
  visualsFixture.reset();
  usePartnerStore.setState({ subjects: [], subjectFilters: {}, subjectPagination: { total_count: 0, limit: 20, offset: 0 } });
});

describe("a chapter reviewed as one lesson: its row", () => {
  it("has one button and none of the earlier review's extras", async () => {
    show("ready_for_review", "ready_to_publish");
    expect(await screen.findByRole("button", { name: "Review" })).toBeInTheDocument();
    expect(screen.getByText("Ready for review")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Progress" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Report" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Publish" })).toBeNull();
  });

  it("says a slow lesson takes longer, with nothing to press", async () => {
    show("taking_longer", "working");
    expect(await screen.findByText("Taking longer than expected")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Stop" })).toBeNull();
  });

  it("offers Start when the upload was saved but never started", async () => {
    show("preparing", "working", undefined, "registered");
    expect(await screen.findByRole("button", { name: "Start" })).toBeInTheDocument();
  });

  it("offers no Stop while changes are being checked, which the server would refuse", async () => {
    show("preparing", "working");
    expect(await screen.findByText(/Finishing the lesson/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Stop" })).toBeNull();
  });

  it("says changes are being checked while the live lesson stays up", async () => {
    show("published_changes_preparing", "live");
    expect(await screen.findByText(/Students keep this version until you publish/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Open lesson" })).toBeNull();
  });
});

describe("the lesson, over the chapter list", () => {
  it("shows each step with its answers and publishes exactly the version read", async () => {
    const lesson = lessonServer(ID, "ready", 0);
    const user = show("ready_for_review", "ready_to_publish", lesson);
    const dialog = await open(user);
    expect(dialog.getByText("The Earth turns").closest("li")).toHaveTextContent("right answer");
    expect(dialog.getByText("Torch → Sun")).toBeInTheDocument();
    await finish(user, dialog);
    expect(dialog.getByText("Explains why day and night happen")).toBeInTheDocument();
    await user.click(dialog.getByRole("button", { name: "Publish to students" }));
    expect(await dialog.findByText("It's live")).toBeInTheDocument();
    expect(lesson.status()).toBe("published");
  });

  it("shows a step's picture from the visual library", async () => {
    server.use(
      http.get("*/v1/visuals/candidates/pic-1", () =>
        HttpResponse.json({ id: "pic-1", title: "SYNTHETIC", image_url: "/v1/visual-images/pic-1?sig=x", spec: { caption: "Facing the Sun is day" } }),
      ),
    );
    const dialog = await open(show("ready_for_review", "ready_to_publish", lessonServer(ID, "ready", 0)));
    const picture = await dialog.findByRole("img", { name: "Facing the Sun is day" });
    expect(picture.getAttribute("src")).toMatch(/\/v1\/visual-images\/pic-1\?sig=x$/);
  });

  it("collects changes, undoes one, and sends the rest in order", async () => {
    const lesson = lessonServer(ID, "ready", 0);
    const user = show("ready_for_review", "ready_to_publish", lesson);
    const dialog = await open(user);
    await user.click(dialog.getByRole("button", { name: "Change question 1 of step 1" }));
    await user.type(dialog.getByRole("textbox"), "Use simpler words");
    await user.click(dialog.getByRole("button", { name: "Done" }));
    await user.click(dialog.getByRole("button", { name: "Remove question 2 of step 1" }));
    await user.click(dialog.getByRole("button", { name: "Remove picture 1" }));
    expect(dialog.getByText("3 changes to send")).toBeInTheDocument();
    await user.click(dialog.getAllByRole("button", { name: "Undo" })[0]);
    expect(dialog.getByText("2 changes to send")).toBeInTheDocument();
    expect(lesson.edits).toEqual([]);

    await finish(user, dialog);
    expect(dialog.queryByRole("button", { name: "Publish to students" })).toBeNull();
    await user.click(dialog.getByRole("button", { name: "Send to Zoovi" }));
    expect(await dialog.findByText("Zoovi is on it")).toBeInTheDocument();
    expect(lesson.edits).toEqual([
      { resource_id: "q-1", target: "item", operation: "regenerate", guidance: "Use simpler words", scope: "shared" },
      { resource_id: "q-2", target: "item", operation: "remove", scope: "shared" },
    ]);
    await user.click(dialog.getByRole("button", { name: "Back to chapters" }));
    const again = await open(user);
    expect(again.getByText("New").closest("li")).toHaveTextContent("Why does your town have night?");
  });

  it("asks before dropping changes that were not sent", async () => {
    const user = show("ready_for_review", "ready_to_publish", lessonServer(ID, "ready", 0));
    const dialog = await open(user);
    await user.click(dialog.getByRole("button", { name: "Remove question 1 of step 1" }));
    await user.click(dialog.getByRole("button", { name: "Close" }));
    await user.click(dialog.getByRole("button", { name: "Stay" }));
    expect(dialog.getByText("1 change to send")).toBeInTheDocument();
    await user.click(dialog.getByRole("button", { name: "Close" }));
    await user.click(dialog.getByRole("button", { name: "Leave" }));
    await waitFor(() => expect(screen.queryByRole("dialog", { name: `Lesson: ${TITLE}` })).toBeNull());
  });

  it("keeps a refused change, never shows its code, and blocks publishing once some were sent", async () => {
    const lesson = lessonServer(ID, "ready", 0);
    const user = show("ready_for_review", "ready_to_publish", lesson);
    const dialog = await open(user);
    await user.click(dialog.getByRole("button", { name: "Remove question 1 of step 1" }));
    await user.click(dialog.getByRole("button", { name: "Remove picture 1" }));
    server.use(
      http.patch(`*/v1/sources/${ID}/draft`, async ({ request }) => {
        const edit = (await request.clone().json()) as { target: string };
        return edit.target === "visual" ? HttpResponse.json({ message: "unsupported_operation" }, { status: 422 }) : undefined;
      }),
    );
    await finish(user, dialog);
    await user.click(dialog.getByRole("button", { name: "Send to Zoovi" }));
    const alert = await dialog.findByRole("alert");
    expect(alert).toHaveTextContent(/1 sent, the rest are still here/);
    expect(alert).not.toHaveTextContent("unsupported_operation");
    // It opens the step whose change was refused.
    expect(dialog.getByRole("heading", { name: "What causes day and night?" })).toBeInTheDocument();
    await user.click(dialog.getByRole("button", { name: "Undo" }));
    await finish(user, dialog);
    expect(dialog.queryByRole("button", { name: "Publish to students" })).toBeNull();
    expect(dialog.getByText("Zoovi is checking your changes")).toBeInTheDocument();
  });

  it("shows the latest lesson instead of publishing one that moved on", async () => {
    const lesson = lessonServer(ID, "ready", 0);
    const user = show("ready_for_review", "ready_to_publish", lesson);
    const dialog = await open(user);
    await finish(user, dialog);
    // Someone else's correction lands meanwhile.
    lesson.answer(`/v1/sources/${ID}/draft`, "PATCH", new Headers({ "If-Match": "1".padStart(64, "0") }), {
      resource_id: "q-1", target: "item", operation: "remove", scope: "shared",
    }); // prettier-ignore
    await user.click(dialog.getByRole("button", { name: "Publish to students" }));
    expect(await dialog.findByRole("alert")).toHaveTextContent(/changed since you reviewed it/);
    expect(dialog.queryByText("What makes day turn into night?")).toBeNull();
    expect(lesson.status()).toBe("ready_for_review");
  });

  it("tells the partner which pages were left out, and still lets them publish", async () => {
    const lesson = lessonServer(ID, "ready", 0);
    const user = show("ready_for_review", "ready_to_publish", lesson, "ready", {
      first_page: 14,
      last_page: 14,
      reason: "solutions_appendix",
      status: "pending",
    });
    const dialog = await open(user);
    await finish(user, dialog);
    expect(dialog.getByRole("note")).toHaveTextContent("Page 14 isn't in this lesson");
    await user.click(dialog.getByRole("button", { name: "Publish to students" }));
    expect(await dialog.findByText("It's live")).toBeInTheDocument();
  });

  it("puts a left-out page back only after the partner agrees to a new lesson", async () => {
    const user = show("ready_for_review", "ready_to_publish", lessonServer(ID, "ready", 0), "ready", {
      first_page: 14,
      last_page: 14,
      reason: "solutions_appendix",
      status: "pending",
    });
    const asked: unknown[] = [];
    server.use(
      http.put(`*/v1/sources/${ID}/excluded-pages`, async ({ request }) => {
        asked.push(await request.json());
        return HttpResponse.json(makeSource({ source_id: ID, state: "queued", partner_status: "preparing", partner_state: "working" }));
      }),
    );
    const dialog = await open(user);
    await finish(user, dialog);
    await user.click(dialog.getByRole("button", { name: "Put it back" }));
    expect(asked).toEqual([]);
    expect(dialog.getByRole("note")).toHaveTextContent("prepares this lesson again");
    await user.click(dialog.getByRole("button", { name: "Prepare again" }));
    expect(await dialog.findByText("Zoovi is on it")).toBeInTheDocument();
    expect(asked).toEqual([{ decision: "include" }]);
  });

  it("offers no way back once the pages were confirmed as left out", async () => {
    const user = show("ready_for_review", "ready_to_publish", lessonServer(ID, "ready", 0), "ready", {
      first_page: 13,
      last_page: 14,
      reason: "solutions_appendix",
      status: "confirmed",
    });
    const dialog = await open(user);
    await finish(user, dialog);
    expect(dialog.getByRole("note")).toHaveTextContent("Pages 13 to 14 aren't in this lesson");
    expect(dialog.queryByRole("button", { name: "Put them back" })).toBeNull();
  });

  it("says nothing about left-out pages when there are none", async () => {
    const user = show("ready_for_review", "ready_to_publish", lessonServer(ID, "ready", 0));
    const dialog = await open(user);
    await finish(user, dialog);
    expect(dialog.queryByRole("note")).toBeNull();
  });

  it("opens a live lesson without a publish button until something changes", async () => {
    const lesson = lessonServer(ID, "live", 60_000);
    const user = show("published", "live", lesson);
    const dialog = await open(user, "Open lesson");
    await finish(user, dialog);
    expect(dialog.getByText("This lesson is live")).toBeInTheDocument();
    expect(dialog.queryByRole("button", { name: "Publish to students" })).toBeNull();
    await user.click(dialog.getByRole("button", { name: "Back" }));
    await user.click(dialog.getByRole("button", { name: "Add a question" }));
    await user.click(dialog.getByRole("button", { name: "Done" }));
    await finish(user, dialog);
    await user.click(dialog.getByRole("button", { name: "Send to Zoovi" }));
    await dialog.findByText("Zoovi is on it");
    expect(lesson.edits[0]).toMatchObject({ resource_id: "step-3", target: "node", operation: "add", value: { kind: "question" } });
    expect(lesson.status()).toBe("published_changes_preparing");
  });
});

describe("changes Zoovi can't finish", () => {
  it("can still be undone from the row", async () => {
    localStorage.setItem(`zoovi_lesson_sent:${ID}`, JSON.stringify({ prompts: [], count: 1 }));
    show("taking_longer", "working");
    expect(await screen.findByRole("button", { name: "Undo changes" })).toBeInTheDocument();
    expect(screen.getByText(/You can wait, or undo them/)).toBeInTheDocument();
  });
});

describe("the chapter's waiting pictures", () => {
  const pictures = () => {
    visualsFixture.reset(() => [
      makeCrop({ id: "p-1", source_id: ID, title: "SYNTHETIC torch", node_title: "What causes day and night?" }),
      makeCrop({ id: "p-2", source_id: ID, title: "SYNTHETIC globe", node_title: "Day and night with a globe" }),
      makeCrop({ id: "p-3", source_id: ID, title: "SYNTHETIC cover", node_title: null }),
    ]);
    const accepted: string[] = [];
    server.use(
      http.post("*/v1/visuals/decisions/accept-all", async ({ request }) => {
        const body = (await request.json()) as { source_id: string; items: { id: string; content_hash: string }[] };
        expect(body.source_id).toBe(ID);
        accepted.push(...body.items.map((i) => i.id));
        return HttpResponse.json({ accepted, skipped: [], conflicts: [] });
      }),
    );
    return accepted;
  };

  it("sit in their own step, and publishing accepts all but those left out", async () => {
    const lesson = lessonServer(ID, "ready", 0);
    const user = show("ready_for_review", "ready_to_publish", lesson);
    const accepted = pictures();
    const dialog = await open(user);
    expect(dialog.getByRole("button", { name: "Leave out picture: SYNTHETIC torch" })).toBeInTheDocument();
    expect(dialog.queryByRole("button", { name: "Leave out picture: SYNTHETIC globe" })).toBeNull();
    await user.click(dialog.getByRole("button", { name: "Leave out picture: SYNTHETIC cover" }));
    await finish(user, dialog);
    expect(accepted).toEqual([]);
    await user.click(dialog.getByRole("button", { name: "Publish to students" }));
    await dialog.findByText("It's live");
    expect([...accepted].sort()).toEqual(["p-1", "p-2"]);
  });

  it("stop the publication when one changed since it was shown", async () => {
    const lesson = lessonServer(ID, "ready", 0);
    const user = show("ready_for_review", "ready_to_publish", lesson);
    pictures();
    server.use(
      http.post("*/v1/visuals/decisions/accept-all", () =>
        HttpResponse.json({ accepted: [], skipped: [], conflicts: [{ id: "p-1", reason: "content_changed" }] }),
      ),
    );
    const dialog = await open(user);
    await finish(user, dialog);
    await user.click(dialog.getByRole("button", { name: "Publish to students" }));
    expect(await dialog.findByRole("alert")).toHaveTextContent("Some pictures changed");
    expect(lesson.status()).toBe("ready_for_review");
  });
});

describe("the book's text", () => {
  it("knows a repeated heading and a table when it sees one", () => {
    expect(sameHeading("1.4 DEFICIENCY DISEASES", "Deficiency  diseases")).toBe(true);
    expect(sameHeading("1.4 Balanced diet", "Deficiency diseases")).toBe(false);
    expect(tableRows("Vitamin | Disease\nA | Loss of vision")).toEqual([["Vitamin", "Disease"], ["A", "Loss of vision"]]);
    expect(tableRows("Region | Grain | Punjab | Roti")).toBeNull();
    expect(tableRows("Two lines\nof plain text")).toBeNull();
  });
});

describe("changes that are being checked", () => {
  it("can all be taken back from the chapter's row, which makes the lesson ready again", async () => {
    const lesson = lessonServer(ID, "ready", 60_000);
    const user = show("ready_for_review", "ready_to_publish", lesson);
    const dialog = await open(user);
    await user.click(dialog.getByRole("button", { name: "Remove question 1 of step 1" }));
    await user.click(dialog.getByRole("button", { name: "Remove question 2 of step 1" }));
    await finish(user, dialog);
    await user.click(dialog.getByRole("button", { name: "Send to Zoovi" }));
    await dialog.findByText("Zoovi is on it");
    expect(lesson.status()).toBe("preparing");
    sourcesFixture.reset(() => [
      makeSource({ source_id: ID, state: "ready", chapter: { ordinal: 1, title: TITLE, first_pdf_page: 1, last_pdf_page: 2 }, partner_status: "preparing", partner_state: "working", partner_actions: [] }),
    ]);
    await usePartnerStore.getState().fetchSubjects();
    await user.click(dialog.getByRole("button", { name: "Back to chapters" }));
    await user.click(await screen.findByRole("button", { name: "Undo changes" }));
    await waitFor(() => expect(lesson.status()).toBe("ready_for_review"));
    expect(lesson.edits).toEqual([]);
    await waitFor(() => expect(screen.queryByRole("button", { name: "Undo changes" })).toBeNull());
  });
});

describe("answers in words", () => {
  it("reads every kind of question", () => {
    const lines = (rule: Parameters<typeof answerOf>[0]["rule"]) => answerOf({ prompt: "", rule }).lines;
    expect(lines({ kind: "numeric", expected: "5", unit: "cm" })).toEqual(["5 cm"]);
    expect(lines({ kind: "numeric_set", expected: ["2", "3"] })).toEqual(["2, 3"]);
    expect(lines({ kind: "string_set", accepted: ["Sun", "the Sun"] })).toEqual(["Sun or the Sun"]);
    expect(lines({ kind: "grouping", groups: [{ name: "Hot", members: ["Sun", "Fire"] }] })).toEqual(["Hot: Sun, Fire"]);
    expect(lines({ kind: "blanks", blanks: [{ accepted: ["east"] }] })).toEqual(["Blank 1: east"]);
    expect(lines({ kind: "judge" })).toBeUndefined();
  });
});
