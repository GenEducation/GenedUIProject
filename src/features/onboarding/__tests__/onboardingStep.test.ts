import { describe, expect, it } from "vitest";
import { deriveStep, type StepFacts } from "../onboardingStep";

const base: StepFacts = {
  hasProfile: true,
  hasName: true,
  voiceDone: true,
  placementEnabled: true,
  placementPhase: "unavailable",
  inProgress: false,
  welcomed: false,
};
const step = (over: Partial<StepFacts>) => deriveStep({ ...base, ...over });

describe("deriveStep: one stop at a time, in order", () => {
  it("shows nothing without a student", () => {
    expect(step({ hasProfile: false })).toBeNull();
  });

  it("greets a student with no name, then asks for it", () => {
    expect(step({ hasName: false, placementPhase: "idle" })).toBe("welcome");
    expect(step({ hasName: false, placementPhase: "idle", welcomed: true })).toBe("name");
  });

  it("asks for the tutor and voice before the test", () => {
    expect(step({ voiceDone: false, placementPhase: "intro" })).toBe("tutor");
    expect(step({ voiceDone: true, placementPhase: "intro" })).toBe("placement");
  });

  it("keeps the test until the server says it's done: it can't be skipped", () => {
    for (const phase of ["intro", "item", "complete", "error"] as const) {
      expect(step({ placementPhase: phase })).toBe("placement");
    }
  });

  it("ends with the arrival, but only for a student who went through onboarding here", () => {
    expect(step({ placementPhase: "unavailable", inProgress: true })).toBe("arrival");
    expect(step({ placementPhase: "unavailable", inProgress: false })).toBeNull();
  });

  it("never flashes the trail at a returning student while the status is unknown", () => {
    expect(step({ placementPhase: "idle" })).toBe("checking");
    expect(step({ placementPhase: "checking", voiceDone: false })).toBe("checking");
  });

  it("keeps a student mid-onboarding on the trail across a reload", () => {
    expect(step({ placementPhase: "checking", inProgress: true, voiceDone: false })).toBe("tutor");
    expect(step({ placementPhase: "checking", inProgress: true })).toBe("placement");
  });

  it("with placement switched off, goes from the tutor straight to the end", () => {
    expect(step({ placementEnabled: false, placementPhase: "idle", inProgress: true })).toBe("arrival");
    expect(step({ placementEnabled: false, placementPhase: "idle" })).toBeNull();
    expect(step({ placementEnabled: false, placementPhase: "idle", inProgress: true, voiceDone: false })).toBe("tutor");
  });
});
