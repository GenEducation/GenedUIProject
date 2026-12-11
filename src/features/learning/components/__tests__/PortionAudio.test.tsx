import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, act, fireEvent } from "@testing-library/react";
import { PortionAudio } from "../PortionStatus";
import { useLessonStore } from "../../useLessonStore";
import { tutorStartsSpeaking } from "@/utils/speaker";

vi.mock("../../reading/passageAudio", async (original) => ({
  ...(await original<typeof import("../../reading/passageAudio")>()),
  fetchPortionAudio: vi.fn(async () => new Blob(["x"], { type: "audio/wav" })),
}));

let play: ReturnType<typeof vi.fn>;
let pause: ReturnType<typeof vi.fn>;
let confirmContentShown: ReturnType<typeof vi.fn>;
let report: ReturnType<typeof vi.fn>;
const initial = useLessonStore.getState();

beforeEach(() => {
  // jsdom has no media playback: a playing element is one whose `paused` is false.
  let paused = true;
  play = vi.fn(function (this: HTMLMediaElement) {
    paused = false;
    this.dispatchEvent(new Event("play"));
    return Promise.resolve();
  });
  pause = vi.fn(function (this: HTMLMediaElement) {
    paused = true;
    this.dispatchEvent(new Event("pause"));
  });
  vi.spyOn(HTMLMediaElement.prototype, "play").mockImplementation(play as never);
  vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(pause as never);
  vi.spyOn(HTMLMediaElement.prototype, "paused", "get").mockImplementation(() => paused);
  URL.createObjectURL = vi.fn(() => "blob:synthetic");
  URL.revokeObjectURL = vi.fn();
  confirmContentShown = vi.fn(async () => {});
  report = vi.fn();
  useLessonStore.setState({
    voiceLink: { act: vi.fn(), hold: vi.fn(), report: report as never },
    instanceId: "inst-1",
    instance: { content_lesson: { portion_id: "portion-1", channel: "voice", shown: false } } as never,
    confirmContentShown: confirmContentShown as never,
    tutorVoiceBusy: false,
  });
});

afterEach(() => {
  vi.restoreAllMocks();
  useLessonStore.setState(initial, true);
});

const lines = () => screen.findByTestId("portion-audio");

describe("the book's lines in voice", () => {
  it("start once the tutor is quiet, never over it", async () => {
    useLessonStore.setState({ tutorVoiceBusy: true });
    render(<PortionAudio />);
    await lines();
    expect(play).not.toHaveBeenCalled();

    act(() => useLessonStore.setState({ tutorVoiceBusy: false }));
    expect(play).toHaveBeenCalledOnce();
  });

  it("pause the moment the tutor speaks and carry on once it is quiet", async () => {
    render(<PortionAudio />);
    await lines();
    expect(play).toHaveBeenCalledOnce();

    act(() => {
      useLessonStore.setState({ tutorVoiceBusy: true });
      tutorStartsSpeaking();
    });
    expect(pause).toHaveBeenCalledOnce();

    act(() => useLessonStore.setState({ tutorVoiceBusy: false }));
    expect(play).toHaveBeenCalledTimes(2);
  });

  it("stay paused when the learner paused them", async () => {
    render(<PortionAudio />);
    const audio = (await lines()) as HTMLAudioElement;
    act(() => audio.pause());

    act(() => useLessonStore.setState({ tutorVoiceBusy: true }));
    act(() => useLessonStore.setState({ tutorVoiceBusy: false }));
    expect(play).toHaveBeenCalledOnce();
  });

  it("count as heard only when played to the end", async () => {
    render(<PortionAudio />);
    const audio = await lines();
    expect(confirmContentShown).not.toHaveBeenCalled();
    fireEvent.ended(audio);
    expect(confirmContentShown).toHaveBeenCalledWith("portion-1", "voice");
  });

  it("a start the browser refuses is tried again at the next quiet moment, and reported", async () => {
    play.mockImplementationOnce(() => Promise.reject(Object.assign(new Error("SYNTHETIC"), { name: "NotAllowedError" })));
    render(<PortionAudio />);
    await lines();
    await act(async () => {});
    expect(report).toHaveBeenCalledWith("book_play_failed", expect.objectContaining({ not_allowed: true }));

    act(() => useLessonStore.setState({ tutorVoiceBusy: true }));
    act(() => useLessonStore.setState({ tutorVoiceBusy: false }));
    expect(play).toHaveBeenCalledTimes(2);
  });

  it("reports each start, the tutor's pause and the end, with numbers only", async () => {
    render(<PortionAudio />);
    const audio = await lines();
    act(() => {
      useLessonStore.setState({ tutorVoiceBusy: true });
      tutorStartsSpeaking();
    });
    act(() => useLessonStore.setState({ tutorVoiceBusy: false }));
    fireEvent.ended(audio);
    expect(report.mock.calls.map(([event]) => event)).toEqual(["book_started", "book_paused", "book_started", "book_ended"]);
    expect(report.mock.calls[1][1]).toMatchObject({ by_tutor: true });
    for (const [, detail] of report.mock.calls) {
      expect(Object.values(detail ?? {}).every((v) => typeof v === "number" || typeof v === "boolean")).toBe(true);
    }
  });

  it("a heard receipt that could not be sent is reported", async () => {
    confirmContentShown.mockRejectedValueOnce(new Error("SYNTHETIC"));
    useLessonStore.setState({ refreshContent: vi.fn(async () => {}) as never });
    render(<PortionAudio />);
    fireEvent.ended(await lines());
    await act(async () => {});
    expect(report).toHaveBeenCalledWith("book_heard_failed", {});
  });
});
