import { describe, it, expect, vi, afterEach } from "vitest";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

/** A Web Audio stand-in that records what was played. */
function fakeAudio() {
  const played: number[] = [];
  const disconnected = { count: 0 };
  const param = () => ({ value: 0, setValueAtTime: vi.fn(), linearRampToValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() });
  class FakeContext {
    state = "running";
    currentTime = 0;
    destination = {};
    resume = vi.fn(async () => undefined);
    createGain() {
      return { gain: param(), connect: (n: unknown) => n, disconnect: () => { disconnected.count += 1; } };
    }
    createOscillator() {
      const osc = { type: "", frequency: param(), connect: (n: unknown) => n, start: vi.fn(), stop: vi.fn() };
      osc.start = vi.fn(() => played.push(osc.frequency.value));
      return osc;
    }
  }
  vi.stubGlobal("AudioContext", FakeContext);
  return { played, disconnected };
}

describe("answer tone", () => {
  it("plays two rising notes for right and one low note for not quite", async () => {
    const audio = fakeAudio();
    const { playAnswerTone } = await import("../answerTone");
    playAnswerTone("right");
    expect(audio.played).toEqual([660, 880]);
    playAnswerTone("not_quite");
    expect(audio.played.slice(2)).toEqual([330]);
  });

  it("is cut off the moment the tutor starts speaking", async () => {
    const audio = fakeAudio();
    const { playAnswerTone } = await import("../answerTone");
    const { tutorStartsSpeaking } = await import("../speaker");
    playAnswerTone("right");
    tutorStartsSpeaking();
    expect(audio.disconnected.count).toBe(1);
  });

  it("is silent, and does not throw, where the browser has no Web Audio", async () => {
    vi.stubGlobal("AudioContext", undefined);
    const { playAnswerTone } = await import("../answerTone");
    expect(() => playAnswerTone("right")).not.toThrow();
  });
});
