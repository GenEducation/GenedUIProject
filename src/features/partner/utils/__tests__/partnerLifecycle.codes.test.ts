import { describe, expect, it } from "vitest";
import {
  ACTION_COPY,
  UNKNOWN_ACTION_COPY,
  actionCopy,
  workingLine,
} from "../partnerLifecycle";
import type { Subject } from "../../types/sources";

/** Copied from the backend: `partner_state._STEP_ACTIONS` values + "resume" + "publish", and `findings.PartnerAction`. */
const BACKEND_PARTNER_ACTIONS = [
  "answer_questions",
  "approve_questions",
  "outcome_check",
  "review_pictures",
  "confirm_pages",
  "upload_again",
  "upload_clearer_pdf",
  "fix_chapter_details",
  "fix_edition_label",
  "fix_outcomes",
  "start",
  "prepare_release", // legacy: filtered out by `visibleActions`, never a card
  "resume",
  "publish",
];

describe("partner action codes", () => {
  it.each(BACKEND_PARTNER_ACTIONS.filter((c) => c !== "prepare_release"))(
    "maps %s to its own card",
    (code) => {
      expect(ACTION_COPY[code]).toBeDefined();
      expect(actionCopy(code)).not.toBe(UNKNOWN_ACTION_COPY);
    },
  );

  it("labels resume Continue", () => {
    expect(actionCopy("resume").button).toBe("Continue");
  });
});

describe("workingLine", () => {
  const done = { stage: "submit", percent: 100 } as Subject["progress"];
  it("says GenEd is writing questions once the run has reported, never the run's last step at 100%", () => {
    expect(workingLine({ state: "invalid", progress: done })).toEqual({
      stage: "Writing practice questions for your review",
      percent: null,
    });
  });
  it("says it is trying again for a failed run within its retries", () => {
    expect(workingLine({ state: "failed", progress: done }).stage).toBe(
      "Trying again",
    );
  });
  it("shows the stage and percent while the run is going", () => {
    expect(workingLine({ state: "running", progress: done })).toEqual({
      stage: "Saving everything",
      percent: 100,
    });
  });
});
