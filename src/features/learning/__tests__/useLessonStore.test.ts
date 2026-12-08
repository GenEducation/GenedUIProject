import { describe, it, expect, beforeEach, vi } from "vitest";
import { playAnswerTone } from "@/utils/answerTone";

vi.mock("@/utils/answerTone", () => ({ playAnswerTone: vi.fn() }));
import { waitFor } from "@testing-library/react";
import {
  CHECK_ITEM, CHECK_ITEM_2, FIGURE_GROUP, LESSON_ID, NODE_1, NODE_2, OPTION_A,
  answerRequests, forbiddenRequests, lessonFixture, makeLessonInstance, replyScript, resumeRequests, turnRequests,
} from "@/test/msw/handlers/lesson";
import { useStudentStore } from "@/features/student/store/useStudentStore";
import { useLessonStore } from "../useLessonStore";
import { replyText } from "../transcript";

const store = () => useLessonStore.getState();
const lastTurn = () => store().turns.at(-1)!;
const settled = () => waitFor(() => expect(store().turns.every((t) => t.status !== "streaming")).toBe(true));

beforeEach(() => {
  lessonFixture.reset();
  store().reset();
  localStorage.setItem("gened_auth_token", "token-synthetic");
});

describe("useLessonStore — loading", () => {
  it("loads the lesson and, on a fresh node, the tutor opens once", async () => {
    await store().load(LESSON_ID);
    expect(store().status).toBe("ready");
    expect(store().payload?.node.title).toBe("SYNTHETIC node 2");
    await settled();
    expect(turnRequests.map((r) => r.kind)).toEqual(["opening"]);
    expect(turnRequests[0].instance_node_id).toBe(NODE_1);
    expect(replyText(lastTurn())).toBe("SYNTHETIC reply.");
  });

  it("rebuilds the transcript from history and does not open again", async () => {
    lessonFixture.setHistory([{
      turn_id: "t-old", kind: "opening", status: "completed", teacher_text: "SYNTHETIC earlier.",
      created_at: "2026-10-09T00:00:00Z", committed_through_seq: 3, figure_group_ids: [FIGURE_GROUP],
    }]);
    await store().load(LESSON_ID);
    expect(turnRequests).toEqual([]);
    expect(store().turns.map(replyText)).toEqual(["SYNTHETIC earlier."]);
    expect(store().presentedFigureIds).toEqual([FIGURE_GROUP]);
    expect(store().focusedFigureId).toBe(FIGURE_GROUP);
  });
});

describe("useLessonStore — turns", () => {
  beforeEach(async () => {
    lessonFixture.setHistory([{ turn_id: "t-old", kind: "opening", status: "completed", created_at: "x", figure_group_ids: [] }]);
    await store().load(LESSON_ID);
  });

  it("sends a learner message with text and latency, and streams the reply", async () => {
    lessonFixture.setScript(replyScript("A ", "B"));
    await store().send("  SYNTHETIC question  ");
    expect(turnRequests[0]).toMatchObject({ kind: "learner_message", text: "SYNTHETIC question", instance_node_id: NODE_1 });
    expect(typeof turnRequests[0].latency_ms).toBe("number");
    expect(lastTurn()).toMatchObject({ learnerText: "SYNTHETIC question", status: "completed" });
    expect(replyText(lastTurn())).toBe("A B");
  });

  it("resumes a dropped stream from its cursor without doubling text", async () => {
    lessonFixture.setScript(replyScript("one ", "two ", "three"));
    lessonFixture.dropAfter(2); // turn_started + "one "
    await store().send("SYNTHETIC question");
    expect(resumeRequests).toEqual([{ turnId: lastTurn().turnId, afterSeq: 2 }]);
    expect(replyText(lastTurn())).toBe("one two three");
    expect(lastTurn().status).toBe("completed");
  });

  it("follows state_changed: the lesson moves to the next node and rereads its payload", async () => {
    const reads = lessonFixture.manifestReads;
    const next = makeLessonInstance({ nodes_done: 2, revision: 5, active_node: { ...makeLessonInstance().active_node!, instance_node_id: NODE_2, title: "SYNTHETIC node 3" } });
    lessonFixture.setScript(() => [
      { type: "state_changed", instance: next },
      { type: "turn_completed", status: "completed", finish_reason: "stop" },
    ]);
    await store().send("done");
    expect(store().instance?.nodes_done).toBe(2);
    await waitFor(() => expect(store().payload?.node.title).toBe("SYNTHETIC node 3"));
    expect(lessonFixture.manifestReads).toBe(reads + 1);
  });
});

describe("useLessonStore — answers", () => {
  beforeEach(async () => {
    lessonFixture.setHistory([{ turn_id: "t-old", kind: "opening", status: "completed", created_at: "x", figure_group_ids: [] }]);
    await store().load(LESSON_ID);
  });

  it("answers with the current revision, then the tutor reacts to the result", async () => {
    const result = await store().answer(CHECK_ITEM, { kind: "choice", option_ids: [OPTION_A] });
    expect(answerRequests[0]).toMatchObject({ item_id: CHECK_ITEM, expected_revision: 4, channel: "choice" });
    expect(result?.outcome).toBe("correct");
    expect(store().instance?.revision).toBe(5);
    await settled();
    expect(turnRequests.at(-1)).toMatchObject({ kind: "result_reaction", attempt_id: result?.attempt_id });
  });

  it("in voice, the reaction is spoken in the conversation, never a chat turn that cuts the reply short", async () => {
    const acts: unknown[] = [];
    useLessonStore.setState({ voiceLink: { act: (...args) => acts.push(args), hold: () => {} } });
    turnRequests.length = 0;
    vi.mocked(playAnswerTone).mockClear();
    const result = await store().answer(CHECK_ITEM, { kind: "choice", option_ids: [OPTION_A] });
    expect(acts).toEqual([[{ intent: "reaction", attempt_id: result?.attempt_id }, null, expect.any(Function)]]);
    expect(turnRequests).toHaveLength(0);
    // The learner hears at once that it was right; the tutor says why.
    expect(playAnswerTone).toHaveBeenCalledWith("right");
  });

  it("in voice, a reaction the voice cannot carry is answered in the chat", async () => {
    useLessonStore.setState({ voiceLink: { act: (_action, _text, inChat) => inChat(), hold: () => {} } });
    turnRequests.length = 0;
    const result = await store().answer(CHECK_ITEM, { kind: "choice", option_ids: [OPTION_A] });
    await settled();
    expect(turnRequests.at(-1)).toMatchObject({ kind: "result_reaction", attempt_id: result?.attempt_id });
  });

  it("in the chat, an answer plays no tone", async () => {
    vi.mocked(playAnswerTone).mockClear();
    await store().answer(CHECK_ITEM, { kind: "choice", option_ids: [OPTION_A] });
    await settled();
    expect(playAnswerTone).not.toHaveBeenCalled();
  });

  it("on a stale revision (409), rereads the lesson and rethrows", async () => {
    lessonFixture.setInstance(makeLessonInstance({ revision: 9 }));
    await expect(store().answer(CHECK_ITEM, { kind: "choice", option_ids: [OPTION_A] })).rejects.toMatchObject({ error_code: "CORE_3103" });
    expect(store().instance?.revision).toBe(9);
  });
});


describe("useLessonStore — moving on to the next part", () => {
  const nextNode = () =>
    makeLessonInstance({
      revision: 4,
      active_node: { ...makeLessonInstance().active_node!, instance_node_id: NODE_2, title: "SYNTHETIC node 3" },
    });

  beforeEach(async () => {
    lessonFixture.setHistory([{ turn_id: "t-old", kind: "opening", status: "completed", created_at: "x", figure_group_ids: [] }]);
    await store().load(LESSON_ID);
    turnRequests.length = 0;
  });

  it("asks the tutor to open the new part after Next step, once the lesson has moved", async () => {
    lessonFixture.setInstance(nextNode());
    await store().done();
    await waitFor(() => expect(turnRequests.map((r) => r.kind)).toEqual(["opening"]));
    expect(turnRequests[0].instance_node_id).toBe(NODE_2);
    await settled();
  });

  it("leaves the opening to the voice session when one is live (it reconnects for the new part)", async () => {
    store().setVoiceSession("synthetic-voice-session");
    lessonFixture.setInstance(nextNode());
    await store().done();
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(turnRequests).toEqual([]);
  });

  it("waits for the turn in flight instead of cutting it off, then opens the new part", async () => {
    const next = nextNode();
    lessonFixture.setScript(() => [
      { type: "state_changed", instance: next },
      { type: "text_delta", text: "Well done." },
      { type: "turn_completed", status: "completed", finish_reason: "stop" },
    ]);
    await store().send("SYNTHETIC answer");
    await waitFor(() => expect(turnRequests.map((r) => r.kind)).toEqual(["learner_message", "opening"]));
    expect(turnRequests[1].instance_node_id).toBe(NODE_2);
    // the first turn finished; it was not interrupted by the opening
    expect(store().turns[0]).toMatchObject({ status: "completed" });
    await settled();
  });
});

describe("useLessonStore — typed turns carry the session language", () => {
  const asLearner = (user_id: string, preferred_language: string | null = null) =>
    useStudentStore.setState({ studentProfile: { user_id, username: user_id, role: "student", preferred_language } as never });

  beforeEach(async () => {
    localStorage.clear();
    asLearner("learner-a");
    useLessonStore.setState({ sessionLanguage: null });
    lessonFixture.setHistory([{ turn_id: "t-old", kind: "opening", status: "completed", created_at: "x", figure_group_ids: [] }]);
    await store().load(LESSON_ID);
    turnRequests.length = 0;
  });

  it("sends the language the learner picked on a hint", async () => {
    store().setSessionLanguage("hi");
    await store().askHint(CHECK_ITEM);
    expect(turnRequests.at(-1)).toMatchObject({ kind: "hint", language: "hi" });
    expect(turnRequests.at(-1)?.modality).toBeUndefined();
    await settled();
  });

  it("keeps a learner's pick for that learner across a reload, ahead of their profile", async () => {
    asLearner("learner-a", "mr");
    store().setSessionLanguage("ta");
    useLessonStore.setState({ sessionLanguage: null }); // a page reload: the store starts empty
    await store().send("SYNTHETIC question");
    expect(turnRequests.at(-1)).toMatchObject({ kind: "learner_message", language: "ta" });
  });

  it("never gives one learner's choice to another learner on the same browser", async () => {
    store().setSessionLanguage("hi-Latn");
    useLessonStore.setState({ sessionLanguage: null });
    asLearner("learner-b", "en");
    await store().send("SYNTHETIC question");
    expect(turnRequests.at(-1)).toMatchObject({ language: "en" }, "learner-b's own profile, not learner-a's Hinglish");
    asLearner("learner-c", null);
    await store().send("SYNTHETIC again");
    expect(turnRequests.at(-1)).toMatchObject({ language: "en" }, "no choice and no profile: English");
  });

  it("ignores and removes the old browser-wide choice that leaked between learners", async () => {
    localStorage.setItem("gened_voice_language", "hi-Latn");
    asLearner("learner-d", "kn");
    await store().send("SYNTHETIC question");
    expect(turnRequests.at(-1)).toMatchObject({ language: "kn" });
    expect(localStorage.getItem("gened_voice_language")).toBeNull();
  });

  it("never sends a tag outside the eight", async () => {
    asLearner("learner-e", "fr");
    localStorage.setItem("gened_lesson_language:learner-e", "fr");
    await store().send("SYNTHETIC question");
    expect(turnRequests.at(-1)).toMatchObject({ language: "en" });
  });
});

describe("useLessonStore — a hint is only a hint turn (R-E5)", () => {
  it("starts a hint turn and never calls /hints, so the ask is counted once", async () => {
    lessonFixture.setHistory([{ turn_id: "t-old", kind: "opening", status: "completed", created_at: "x", figure_group_ids: [] }]);
    await store().load(LESSON_ID);
    turnRequests.length = 0;
    await store().askHint(CHECK_ITEM);
    expect(turnRequests.map((r) => r.kind)).toEqual(["hint"]);
    expect(forbiddenRequests).toEqual([]);
    await settled();
  });
});

describe("useLessonStore — the tutor decides when the check appears; only answers move a step on (backend ADR 0045)", () => {
  const w2 = (presented: boolean) =>
    makeLessonInstance({
      active_node: { ...makeLessonInstance().active_node!, instance_node_id: NODE_1, check_presented: presented, done_available: false },
    });

  it("confirms no delivery and reads the lesson again after a reply while the check is not on screen", async () => {
    lessonFixture.setInstance(w2(false));
    lessonFixture.setHistory([{ turn_id: "t-old", kind: "opening", status: "completed", created_at: "x", figure_group_ids: [] }]);
    await store().load(LESSON_ID);
    turnRequests.length = 0;
    lessonFixture.setInstance(w2(true)); // the tutor's reply presented the check on the server
    await store().send("SYNTHETIC I think I can try it now");
    await waitFor(() => expect(store().instance?.active_node?.check_presented).toBe(true));
    expect(store().instance?.active_node?.instance_node_id).toBe(NODE_1); // presenting never moves the step on
    expect(turnRequests.map((r) => r.kind)).toEqual(["learner_message"]);
    await settled();
  });

  it("never reads it again once the check is on screen: the answer on its card decides", async () => {
    lessonFixture.setInstance(w2(true));
    lessonFixture.setHistory([{ turn_id: "t-old", kind: "opening", status: "completed", created_at: "x", figure_group_ids: [] }]);
    await store().load(LESSON_ID);
    lessonFixture.setInstance(makeLessonInstance({ nodes_done: 1, active_node: { ...makeLessonInstance().active_node!, instance_node_id: NODE_2 } }));
    await store().send("SYNTHETIC question");
    await settled();
    expect(store().instance?.active_node?.instance_node_id).toBe(NODE_1);
  });
});


describe("useLessonStore — a W2 lesson's later try asks another question", () => {
  it("reads the step's payload again when the question on screen is not the one it carries", async () => {
    const onScreen = (id: string) =>
      makeLessonInstance({
        active_node: { ...makeLessonInstance().active_node!, instance_node_id: NODE_1, check_presented: true, done_available: false,
          check_item_ids: [id], answered_item_ids: [] },
      });
    lessonFixture.setInstance(onScreen(CHECK_ITEM));
    lessonFixture.setHistory([{ turn_id: "t-old", kind: "opening", status: "completed", created_at: "x", figure_group_ids: [] }]);
    await store().load(LESSON_ID);
    expect(store().payload?.node.check_items.map((c) => c.id)).toEqual([CHECK_ITEM]);
    const reads = lessonFixture.payloadReads;
    // After a wrong answer the ladder asks a different question: the view names it, and the payload is read again to draw it.
    lessonFixture.carryInPayload(CHECK_ITEM_2);
    lessonFixture.setInstance(onScreen(CHECK_ITEM_2));
    await store().refreshContent(); // the lesson state as the receipt of the reply that presented it returns it
    await waitFor(() => expect(store().payload?.node.check_items.map((c) => c.id)).toEqual([CHECK_ITEM_2]));
    expect(lessonFixture.payloadReads).toBeGreaterThan(reads);
  });
});

describe("useLessonStore — a pick on the board's chips", () => {
  beforeEach(async () => {
    lessonFixture.setHistory([{ turn_id: "t-old", kind: "opening", status: "completed", created_at: "x", figure_group_ids: [] }]);
    await store().load(LESSON_ID);
    turnRequests.length = 0;
  });

  it("is a conversation-only message in chat, never an answer", async () => {
    await store().pick("practice_question", "SYNTHETIC why do the screws fall?");
    expect(turnRequests.at(-1)).toMatchObject({
      kind: "learner_message", text: "SYNTHETIC why do the screws fall?", routing_mode: "conversation_only",
      screen_intent: "practice_question",
    });
    await settled();
  });

  it("goes to the voice conversation when one is live, and sends no chat turn", async () => {
    const acts: unknown[] = [];
    useLessonStore.setState({ voiceLink: { act: (...args) => acts.push(args), hold: () => {} } });
    await store().pick("concepts", "Can you explain the key ideas of this step simply?");
    expect(acts).toEqual([[
      { intent: "concepts", text: "Can you explain the key ideas of this step simply?" },
      "Can you explain the key ideas of this step simply?",
      expect.any(Function),
    ]]);
    expect(turnRequests).toHaveLength(0);
  });

  it("in voice, an activity attempt's reaction is spoken in the conversation", async () => {
    const acts: unknown[] = [];
    useLessonStore.setState({ voiceLink: { act: (...args) => acts.push(args), hold: () => {} } });
    await store().afterActivity(NODE_1, "attempt-synthetic", "SYNTHETIC heard");
    expect(acts).toEqual([[{ intent: "reaction", activity_attempt_id: "attempt-synthetic" }, "SYNTHETIC heard", expect.any(Function)]]);
    expect(turnRequests).toHaveLength(0);
  });

  it("a pick the voice cannot carry goes to the chat as a screen turn", async () => {
    useLessonStore.setState({ voiceLink: { act: (_action, _text, inChat) => inChat(), hold: () => {} } });
    await store().pick("concepts", "SYNTHETIC explain it simply");
    await waitFor(() => expect(turnRequests.at(-1)).toMatchObject({ kind: "learner_message", screen_intent: "concepts" }));
    await settled();
  });
});

describe("useLessonStore — a spoken reply cut off", () => {
  it("keeps in the chat only the sentences heard to their end", () => {
    useLessonStore.setState({ turns: [{
      turnId: "t-voice", status: "completed", deltas: [{ seq: 2, text: "SYNTHETIC heard. " }, { seq: 3, text: "SYNTHETIC unheard." }],
    } as never] });
    store().voiceTurnHeard("t-voice", 2);
    expect(store().turns[0]).toMatchObject({ status: "interrupted", deltas: [{ seq: 2, text: "SYNTHETIC heard. " }] });
    store().voiceTurnHeard("t-voice", 0);
    expect(store().turns[0].deltas).toEqual([]);
  });
});
