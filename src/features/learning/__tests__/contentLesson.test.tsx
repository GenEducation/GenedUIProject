import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen, waitFor, act, fireEvent } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { server } from "@/test/msw/server";
import { LESSON_ID, NODE_2, lessonFixture, makeLessonInstance, turnRequests } from "@/test/msw/handlers/lesson";
import type { ContentLessonState, InstanceState } from "@/features/student/learner/types";
import { BoardPanel } from "../components/BoardPanel";
import { useContentPortion } from "../reading/useContentPortion";
import { useLessonStore } from "../useLessonStore";

const BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";
const PORTION = "77777777-0000-4000-8000-000000000001";
const LINES = ["SYNTHETIC first printed line.", "SYNTHETIC second printed line."];

const lesson = (over: Partial<ContentLessonState> = {}): ContentLessonState => ({
  phase: "teaching", unit_id: "u-1", portion_id: null, pending_item_id: null, feedback_attempt_id: null,
  shown: false, channel: "chat", taught_units: [], unresolved_units: [], ...over,
});
const contentInstance = (over: Partial<ContentLessonState> = {}, progress = { unit_position: 3, unit_count: 13, taught: 0, to_revisit: 0 }): InstanceState =>
  makeLessonInstance({ revision: 7, content_lesson: lesson(over), content_progress: progress });

const store = () => useLessonStore.getState();
let assignments: Array<Record<string, unknown> | null>;
let shown: Array<{ portion: string; body: Record<string, unknown> }>;
let delivered: Array<{ turn: string; body: Record<string, unknown> }>;

beforeEach(() => {
  lessonFixture.reset();
  store().reset();
  localStorage.setItem("gened_auth_token", "token-synthetic");
  assignments = [];
  shown = [];
  delivered = [];
  server.use(
    http.get(`${BASE}/v1/instances/:id/content/assignment`, () => {
      assignments.push(null);
      return HttpResponse.json({ revision: 7, lesson: lesson({ portion_id: PORTION }), source: LINES });
    }),
    http.post(`${BASE}/v1/instances/:id/content/assignment`, async ({ request }) => {
      assignments.push((await request.json()) as Record<string, unknown>);
      const assigned = contentInstance({ portion_id: PORTION });
      lessonFixture.setInstance({ ...assigned, revision: 8 });
      return HttpResponse.json({ revision: 8, lesson: lesson({ portion_id: PORTION }), source: LINES });
    }),
    http.post(`${BASE}/v1/instances/:id/content/portions/:portion/shown`, async ({ params, request }) => {
      shown.push({ portion: String(params.portion), body: (await request.json()) as Record<string, unknown> });
      return HttpResponse.json({ revision: 9, lesson: lesson({ portion_id: PORTION, shown: true }), source: [] });
    }),
    http.post(`${BASE}/v1/instances/:id/content/turns/:turn/delivered`, async ({ params, request }) => {
      delivered.push({ turn: String(params.turn), body: (await request.json()) as Record<string, unknown> });
      return HttpResponse.json({ revision: 10, lesson: lesson({ portion_id: PORTION, shown: true }), source: [] });
    }),
  );
});

/** The lesson screen's two halves for a content-led portion: the hook that reads the assignment, and the board whose book shows it. */
function Lesson() {
  useContentPortion(LESSON_ID);
  return <BoardPanel />;
}

describe("the assigned portion, shown in the book", () => {
  it("asks for a portion only when none is assigned, prints lines the book lacks as they are, marks them, and confirms once", async () => {
    lessonFixture.setInstance(contentInstance());
    await store().load(LESSON_ID);
    render(<Lesson />);
    const card = await screen.findByTestId("now-reading");
    // One assignment, at the revision the learner saw; after it, the state is only read again.
    expect(assignments.filter(Boolean)).toEqual([{ request_id: expect.any(String), expected_revision: 7, channel: "chat" }]);
    expect(card).toHaveAttribute("aria-current", "true");
    expect(card).toHaveAttribute("data-portion-id", PORTION);
    expect(Array.from(card.querySelectorAll("[data-source-line]")).map((p) => p.textContent)).toEqual(LINES);
    await waitFor(() => expect(shown).toHaveLength(1));
    expect(shown[0]).toMatchObject({ portion: PORTION, body: { channel: "chat" } });
    expect(screen.getByTestId("chapter-position")).toHaveTextContent("Part 3 of 13 of the chapter");
    await act(() => new Promise((r) => setTimeout(r, 50)));
    expect(shown).toHaveLength(1);
  });

  it("an already assigned portion is read, never assigned again", async () => {
    lessonFixture.setInstance(contentInstance({ portion_id: PORTION }));
    await store().load(LESSON_ID);
    render(<Lesson />);
    await screen.findByTestId("now-reading");
    expect(assignments).toEqual([null]);
  });

  it("confirms nothing while the tab is hidden, and confirms once it is shown", async () => {
    const visibility = vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
    lessonFixture.setInstance(contentInstance({ portion_id: PORTION }));
    await store().load(LESSON_ID);
    render(<Lesson />);
    await screen.findByTestId("now-reading");
    await act(() => new Promise((r) => setTimeout(r, 50)));
    expect(shown).toEqual([]);
    // The tab comes to the front: the book checks again and confirms.
    visibility.mockReturnValue("visible");
    act(() => { document.dispatchEvent(new Event("visibilitychange")); });
    await waitFor(() => expect(shown).toHaveLength(1));
    visibility.mockRestore();
  });

  it("a closed book confirms nothing and asks to be opened; opening it confirms", async () => {
    const visibility = vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
    lessonFixture.setInstance(contentInstance({ portion_id: PORTION }));
    await store().load(LESSON_ID);
    render(<Lesson />);
    await screen.findByTestId("now-reading");
    fireEvent.click(screen.getByRole("button", { name: /Book/ }));
    visibility.mockRestore();
    await act(() => new Promise((r) => setTimeout(r, 50)));
    expect(shown).toEqual([]);
    const button = screen.getByRole("button", { name: /Book/ });
    expect(button).toHaveAttribute("data-new-part");
    fireEvent.click(button);
    await waitFor(() => expect(shown).toHaveLength(1));
  });

  it("shows how many parts are to come back to", async () => {
    lessonFixture.setInstance(contentInstance({ portion_id: PORTION }, { unit_position: 5, unit_count: 13, taught: 3, to_revisit: 1 }));
    await store().load(LESSON_ID);
    render(<Lesson />);
    expect(await screen.findByTestId("chapter-position")).toHaveTextContent("Part 5 of 13 of the chapter · 1 to come back to");
  });
});

describe("content-led turns", () => {
  it("loading never starts a reply by itself; the first open starts one opening after its portion is assigned", async () => {
    lessonFixture.setInstance(contentInstance());
    await store().load(LESSON_ID);
    expect(turnRequests).toEqual([]);
    render(<Lesson />);
    await waitFor(() => expect(turnRequests.map((r) => r.kind)).toEqual(["opening"]));
    await act(() => new Promise((r) => setTimeout(r, 50)));
    store().openContentLesson();
    expect(turnRequests).toHaveLength(1);
  });

  const stepTwo = (over: Partial<ContentLessonState> = {}): InstanceState => {
    const next = contentInstance({ portion_id: PORTION, ...over }, { unit_position: 4, unit_count: 13, taught: 3, to_revisit: 0 });
    return {
      ...next,
      active_node: { ...next.active_node!, instance_node_id: NODE_2 },
      content_progress: { ...next.content_progress!, opening_due: true },
    };
  };

  it("the tutor opens each new step once, without the page being loaded again", async () => {
    lessonFixture.setInstance(contentInstance());
    await store().load(LESSON_ID);
    render(<Lesson />);
    await waitFor(() => expect(turnRequests).toHaveLength(1));
    await waitFor(() => expect(store().turns.at(-1)?.status).toBe("completed"));
    lessonFixture.setInstance({ ...stepTwo(), revision: 12 });
    await act(() => store().refreshContent());
    await waitFor(() => expect(turnRequests.map((r) => [r.kind, r.instance_node_id])).toEqual([["opening", expect.any(String)], ["opening", NODE_2]]));
    await act(() => store().refreshContent());
    await act(() => new Promise((r) => setTimeout(r, 50)));
    expect(turnRequests).toHaveLength(2);
  });

  it("a new step that starts with an owed question is opened too, with no portion to read", async () => {
    lessonFixture.setInstance(stepTwo({ phase: "question_ready", portion_id: null }));
    await store().load(LESSON_ID);
    render(<Lesson />);
    await waitFor(() => expect(turnRequests.map((r) => r.kind)).toEqual(["opening"]));
  });

  it("a new step that starts at its activity is opened too, with no portion to read", async () => {
    lessonFixture.setInstance(stepTwo({ phase: "consolidating", portion_id: null }));
    await store().load(LESSON_ID);
    render(<Lesson />);
    await waitFor(() => expect(turnRequests.map((r) => [r.kind, r.instance_node_id])).toEqual([["opening", NODE_2]]));
    await act(() => store().refreshContent());
    await act(() => new Promise((r) => setTimeout(r, 50)));
    expect(turnRequests).toHaveLength(1);
  });

  it("a step under way at its activity is not opened again when the page is loaded", async () => {
    const under = stepTwo({ phase: "consolidating", portion_id: null });
    lessonFixture.setInstance({ ...under, content_progress: { ...under.content_progress!, opening_due: false } });
    await store().load(LESSON_ID);
    render(<Lesson />);
    await act(() => new Promise((r) => setTimeout(r, 50)));
    expect(turnRequests).toHaveLength(0);
  });

  it.each([
    ["at an owed question", { phase: "question_ready", portion_id: null }],
    ["at its activity", { phase: "consolidating", portion_id: null }],
    ["at a part already assigned", { phase: "teaching", portion_id: PORTION }],
  ] as const)("the page, on screen before the lesson has loaded, still opens a step %s", async (_, state) => {
    lessonFixture.setInstance(stepTwo(state));
    render(<Lesson />);
    await act(() => store().load(LESSON_ID));
    await waitFor(() => expect(turnRequests.map((r) => [r.kind, r.instance_node_id])).toEqual([["opening", NODE_2]]));
    await act(() => new Promise((r) => setTimeout(r, 50)));
    expect(turnRequests).toHaveLength(1);
  });

  it("in voice mode a new step is left to the voice session, and opened in chat once the learner leaves voice", async () => {
    lessonFixture.setInstance(stepTwo({ phase: "consolidating", portion_id: null }));
    await store().load(LESSON_ID);
    act(() => store().setVoiceMode(true)); // no session yet: a new step reconnects the microphone first
    render(<Lesson />);
    await act(() => new Promise((r) => setTimeout(r, 50)));
    expect(turnRequests).toHaveLength(0);
    act(() => store().setVoiceMode(false));
    await waitFor(() => expect(turnRequests.map((r) => r.kind)).toEqual(["opening"]));
  });

  it("asks for the next portion once although voice starts meanwhile", async () => {
    lessonFixture.setInstance(contentInstance());
    await store().load(LESSON_ID);
    render(<Lesson />);
    act(() => store().setVoiceSession("voice-synthetic"));
    await screen.findByTestId("now-reading");
    await act(() => new Promise((r) => setTimeout(r, 50)));
    expect(assignments.filter(Boolean)).toHaveLength(1);
  });

  it("a lesson already under way opens nothing: the server says this step was opened before", async () => {
    lessonFixture.setInstance(contentInstance({ portion_id: PORTION }, { unit_position: 4, unit_count: 13, taught: 3, to_revisit: 0 }));
    await store().load(LESSON_ID);
    render(<Lesson />);
    await screen.findByTestId("now-reading");
    await act(() => new Promise((r) => setTimeout(r, 50)));
    expect(turnRequests).toEqual([]);
  });

  it("a completed text reply is acknowledged once, at the revision it was admitted on, after it was rendered", async () => {
    lessonFixture.setInstance(contentInstance({ portion_id: PORTION, shown: true }));
    lessonFixture.setHistory([{ turn_id: "t-old", kind: "opening", status: "completed", created_at: "x", figure_group_ids: [] }]);
    await store().load(LESSON_ID);
    await store().send("SYNTHETIC I read it.");
    await waitFor(() => expect(delivered).toHaveLength(1));
    const turn = store().turns.at(-1)!;
    expect(delivered[0]).toEqual({
      turn: turn.turnId,
      body: { request_id: expect.any(String), expected_revision: 7, channel: "chat", terminal_seq: turn.lastSeq, boundary: "text_rendered" },
    });
    const turnsBefore = turnRequests.length;
    await store().refreshContent();
    expect(turnRequests).toHaveLength(turnsBefore); // a refresh re-reads state and starts no reply
  });

  it("an interrupted reply is never acknowledged", async () => {
    lessonFixture.setInstance(contentInstance({ portion_id: PORTION, shown: true }));
    lessonFixture.setHistory([{ turn_id: "t-old", kind: "opening", status: "completed", created_at: "x", figure_group_ids: [] }]);
    await store().load(LESSON_ID);
    lessonFixture.setScript(() => [
      { type: "text_delta", text: "SYNTHETIC half" },
      { type: "turn_interrupted", status: "interrupted", cause: "client_stop" } as never,
    ]);
    await store().send("SYNTHETIC wait");
    await act(() => new Promise((r) => setTimeout(r, 50)));
    expect(delivered).toEqual([]);
  });

  it("a reload while feedback is owed resumes that answer's feedback reply once, and acknowledges it", async () => {
    lessonFixture.setInstance(contentInstance({ phase: "feedback", feedback_attempt_id: "attempt-synthetic", pending_item_id: "item-synthetic", shown: true }));
    lessonFixture.setHistory([{ turn_id: "t-old", kind: "opening", status: "completed", created_at: "x", figure_group_ids: [] }]);
    await store().load(LESSON_ID);
    await waitFor(() => expect(delivered).toHaveLength(1));
    expect(turnRequests.map((r) => [r.kind, r.attempt_id])).toEqual([["result_reaction", "attempt-synthetic"]]);
    expect(delivered[0].body).toMatchObject({ channel: "chat", boundary: "text_rendered" });
  });

  it("a reload with nothing owed starts no reply", async () => {
    lessonFixture.setInstance(contentInstance({ phase: "question_open", pending_item_id: "item-synthetic", shown: true }));
    lessonFixture.setHistory([{ turn_id: "t-old", kind: "opening", status: "completed", created_at: "x", figure_group_ids: [] }]);
    await store().load(LESSON_ID);
    await act(() => new Promise((r) => setTimeout(r, 50)));
    expect(turnRequests).toEqual([]);
  });
});
