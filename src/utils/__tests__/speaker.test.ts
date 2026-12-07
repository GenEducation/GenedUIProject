import { describe, it, expect, vi, beforeEach } from "vitest";
import { claimReadAloud, holdsReadAloud, readAloudAvailable, releaseReadAloud, tutorStartsSpeaking } from "../speaker";

const player = () => ({ stop: vi.fn() });

beforeEach(() => tutorStartsSpeaking()); // no player left over from another test

describe("the speaker", () => {
  it("lets one read-aloud play at a time: starting one stops the one before it", () => {
    const first = player();
    const second = player();
    claimReadAloud(first);
    claimReadAloud(second);
    expect(first.stop).toHaveBeenCalledOnce();
    expect(second.stop).not.toHaveBeenCalled();
    expect(holdsReadAloud(second)).toBe(true);
    expect(holdsReadAloud(first)).toBe(false);
  });

  it("gives the tutor's voice the speaker: what is being read aloud stops", () => {
    const reading = player();
    claimReadAloud(reading);
    tutorStartsSpeaking();
    expect(reading.stop).toHaveBeenCalledOnce();
    expect(holdsReadAloud(reading)).toBe(false);
  });

  it("stops nothing once the player has finished", () => {
    const reading = player();
    claimReadAloud(reading);
    releaseReadAloud(reading);
    tutorStartsSpeaking();
    expect(reading.stop).not.toHaveBeenCalled();
  });

  it.each([
    [true, false, true],
    [true, true, true],
    [false, false, true],
    [false, true, false],
  ])("reading step %s, tutor busy %s: read-aloud available %s", (readingStep, tutorBusy, expected) => {
    expect(readAloudAvailable({ readingStep, tutorBusy })).toBe(expected);
  });
});
