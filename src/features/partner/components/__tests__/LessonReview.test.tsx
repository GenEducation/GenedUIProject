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
import { LessonQuestionText } from "../review/LessonQuestionText";
import { answerOf, asLessonQuestion, sameHeading, tableRows } from "@/features/partner/utils/lessonReview";

vi.mock("framer-motion", async () =>
  (await import("../visuals/__tests__/framerPassthrough")).framerPassthrough(),
);
vi.mock("../IngestedPdfViewer", () => ({ IngestedPdfViewer: () => null }));

import { SubjectRegistry } from "../SubjectRegistry";
import { formatProblem, keepMarks, keyFields, textsOf } from "../QuestionFormats";
import type { AddedQuestion } from "@/features/partner/types/sources";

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
    await user.click(dialog.getByRole("button", { name: "Remove question 1 of step 3" }));
    await finish(user, dialog);
    await user.click(dialog.getByRole("button", { name: "Send to Zoovi" }));
    await dialog.findByText("Zoovi is on it");
    expect(lesson.edits[0]).toMatchObject({ resource_id: "q-4", operation: "remove" });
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

describe("adding a question to a step", () => {
  const start = async () => {
    const lesson = lessonServer(ID, "ready", 60_000);
    const user = show("ready_for_review", "ready_to_publish", lesson);
    const dialog = await open(user);
    await user.click(dialog.getByRole("button", { name: "Add a question" }));
    return { lesson, user, dialog };
  };
  const card = (dialog: ReturnType<typeof within>) => dialog.findByRole("region", { name: "Suggested question" });

  it("shows a whole question first, and puts it in the step at once when accepted", async () => {
    const { lesson, user, dialog } = await start();
    await user.click(dialog.getByRole("button", { name: "Suggest a question" }));
    const shown = within(await card(dialog));
    expect(shown.getByText("The seasons")).toBeInTheDocument();
    expect(shown.getByText("(right answer)")).toBeInTheDocument();
    expect(lesson.edits).toEqual([]);
    await user.click(shown.getByRole("button", { name: "Accept" }));
    expect(await dialog.findByText("3 questions")).toBeInTheDocument();
    expect(dialog.getByText("New")).toBeInTheDocument();
    expect(dialog.queryByRole("region", { name: "Suggested question" })).toBeNull();
    expect(lesson.edits).toMatchObject([{ resource_id: "step-1", target: "node", operation: "add" }]);
    await finish(user, dialog);
    await user.click(dialog.getByRole("button", { name: "Publish to students" }));
    expect(await dialog.findByText("It's live")).toBeInTheDocument();
  });

  it("asks about the partner's idea, and for another without repeating what was turned down", async () => {
    const { lesson, user, dialog } = await start();
    await user.type(dialog.getByRole("textbox", { name: "What should the new question ask?" }), "Why is noon bright?");
    await user.click(dialog.getByRole("button", { name: "Suggest a question" }));
    await user.click(within(await card(dialog)).getByRole("button", { name: "Try another" }));
    expect(await dialog.findByText("Why is noon bright? (2)")).toBeInTheDocument();
    expect(lesson.asked).toMatchObject([
      { idea: "Why is noon bright?", declined: [] },
      { idea: "Why is noon bright?", declined: ["Why is noon bright?"] },
    ]);
  });

  it("says why the device can't show an edited question before it is added", async () => {
    const { lesson, user, dialog } = await start();
    await user.click(dialog.getByRole("button", { name: "Suggest a question" }));
    await user.click(within(await card(dialog)).getByRole("button", { name: "Edit" }));
    const choices = dialog.getByDisplayValue(/A power cut/);
    await user.clear(choices);
    await user.type(choices, `The seasons\n${"long ".repeat(20)}`);
    await user.click(dialog.getByRole("button", { name: "Add to this step" }));
    expect(dialog.getByText("Mark the correct choice.")).toBeInTheDocument();
    await user.click(dialog.getByRole("radio", { name: "The seasons" }));
    await user.click(dialog.getByRole("button", { name: "Add to this step" }));
    expect(await dialog.findByText(/Option 2 is too long for the device/)).toBeInTheDocument();
    expect(lesson.edits).toEqual([]);
    await user.click(dialog.getByRole("button", { name: "Add for web only" }));
    expect(await dialog.findByText("3 questions")).toBeInTheDocument();
  });

  it("takes a question the partner wrote, and offers no answer type a child would type", async () => {
    const { lesson, user, dialog } = await start();
    await user.click(dialog.getByRole("button", { name: "Write it myself" }));
    const types = within(dialog.getByRole("combobox", { name: "Answer type" })).getAllByRole("option").map((o) => o.textContent);
    expect(types).not.toContain("Short typed answer");
    expect(types).not.toContain("Activity (free answer)");
    await user.type(dialog.getByRole("textbox", { name: "Question" }), "Is it day now?");
    await user.click(dialog.getByRole("button", { name: "Add to this step" }));
    expect(await dialog.findByText(/at least two different choices/)).toBeInTheDocument();
    expect(lesson.edits).toEqual([]);
  });

  it("keeps the suggestion and says why when it is refused", async () => {
    const { user, dialog } = await start();
    await user.click(dialog.getByRole("button", { name: "Suggest a question" }));
    await card(dialog);
    server.use(http.patch(`*/v1/sources/${ID}/draft`, () => HttpResponse.json({ message: "This step already has 16 questions." }, { status: 422 })));
    await user.click(dialog.getByRole("button", { name: "Accept" }));
    expect(await dialog.findByText("This step already has 16 questions.")).toBeInTheDocument();
    expect(dialog.getByRole("region", { name: "Suggested question" })).toBeInTheDocument();
  });

  it("keeps changes that were not sent when a question is accepted", async () => {
    const lesson = lessonServer(ID, "ready", 60_000);
    const user = show("ready_for_review", "ready_to_publish", lesson);
    const dialog = await open(user);
    await user.click(dialog.getByRole("button", { name: "Remove question 1 of step 1" }));
    await user.click(dialog.getByRole("button", { name: "Add a question" }));
    await user.click(dialog.getByRole("button", { name: "Suggest a question" }));
    await user.click(within(await card(dialog)).getByRole("button", { name: "Accept" }));
    expect(await dialog.findByText("3 questions")).toBeInTheDocument();
    expect(lesson.asked[0]).toMatchObject({ removed: ["q-1"] });
    expect(dialog.getByText("Will be removed")).toBeInTheDocument();
    await finish(user, dialog);
    await user.click(dialog.getByRole("button", { name: "Send to Zoovi" }));
    await dialog.findByText("Zoovi is on it");
    expect(lesson.edits.map((e) => e.operation)).toEqual(["add", "remove"]);
  });

  it("keeps the partner's own question until it is added or cancelled", async () => {
    const { user, dialog } = await start();
    await user.click(dialog.getByRole("button", { name: "Write it myself" }));
    expect(dialog.getByText("Add or cancel your question first")).toBeInTheDocument();
    expect(dialog.getByRole("button", { name: "Next" })).toBeDisabled();
    await user.click(dialog.getByRole("button", { name: "Close" }));
    expect(dialog.getByText("Leave without adding your question?")).toBeInTheDocument();
    await user.click(dialog.getByRole("button", { name: "Stay" }));
    await user.click(dialog.getByRole("button", { name: "Cancel" }));
    expect(dialog.getByRole("button", { name: "Next" })).toBeEnabled();
  });
});

describe("editing a question's answer", () => {
  const base: AddedQuestion = { id: "q", section_key: "s", concept_key: "c", prompt: "SYNTHETIC?", origin: "ai_assisted", answer_kind: "mcq" };
  const same = (q: Partial<AddedQuestion>) => {
    const whole = { ...base, ...q };
    return keyFields(whole.answer_kind, textsOf(whole));
  };

  it("keeps the right answer with its own words when lines move", () => {
    const before = ["Rock", "Table", "Mango", "Shoe"];
    expect(keepMarks(before, ["Table", "Mango", "Shoe"], [2])).toEqual([1]);
    expect(keepMarks(before, ["Rock", "Table", "Mangoes", "Shoe"], [2])).toEqual([2]);
    expect(keepMarks(before, ["Rock", "Table", "Shoe"], [2])).toEqual([]);
    expect(keepMarks(before, ["Pen", "Cup", "Hat", "Bag"], [2])).toEqual([]);
  });

  it("opens and saves a question without changing it", () => {
    const slider = { answer_kind: "numeric" as const, expected_numeric: "4", entry: { mode: "slider" as const, min: "0", max: "10", step: "1" } };
    expect(same(slider)).toEqual({ expected_numeric: "4", entry: slider.entry });
    expect(same({ answer_kind: "blanks", blank_answers: [["big", "large"]], word_bank: ["big", "red", "hot"] })).toEqual({
      blank_answers: [["big", "large"]],
      word_bank: ["big", "red", "hot"],
    });
    const sums = { match_left: ["2 + 1 = ?", "b", "c"], match_right: ["3", "y", "z"], match_pairs: [0, 1, 2].map((i) => ({ left: i, right: i })) };
    expect(same({ answer_kind: "matching", ...sums })).toEqual(sums);
  });

  it("says what is wrong before the server would refuse it", () => {
    const line = { mode: "number_line" as const, min: "0", max: "1", step: "1/4" };
    expect(formatProblem({ ...base, answer_kind: "numeric", expected_numeric: "7", entry: line })).toMatch(/isn't a point on the line/);
    expect(formatProblem({ ...base, answer_kind: "numeric", expected_numeric: "3/4", entry: line })).toBeNull();
    expect(formatProblem({ ...base, answer_kind: "multi_select", options: ["a", "b", "c"], correct_option_indexes: [1] })).toMatch(/at least two/);
    const twice = { match_left: ["a", "b", "c"], match_right: ["x", "x", "z"], match_pairs: [0, 1, 2].map((i) => ({ left: i, right: i })) };
    expect(formatProblem({ ...base, answer_kind: "matching", ...twice })).toMatch(/different from the others/);
  });

  it("shows the words a fill-in-the-blank offers, in the lesson and in a suggestion", () => {
    const words = ["after", "never", "before"];
    const rule = { kind: "blanks" as const, blanks: [{ accepted: ["before"] }] };
    const suggested = asLessonQuestion({ ...base, answer_kind: "blanks", blank_answers: [["before"]], word_bank: words });
    for (const question of [{ prompt: "SYNTHETIC [1].", options: words.map((text, i) => ({ id: `${i}`, text })), rule }, suggested]) {
      const { unmount } = render(<LessonQuestionText question={question} />);
      const shown = within(screen.getByRole("list", { name: "Words to choose from" })).getAllByRole("listitem");
      expect(shown.map((w) => w.textContent)).toEqual(words);
      expect(screen.getByText("Blank 1: before")).toBeInTheDocument();
      unmount();
    }
    render(<LessonQuestionText question={{ prompt: "SYNTHETIC [1].", rule }} />);
    expect(screen.queryByRole("list", { name: "Words to choose from" })).toBeNull();
  });
});
