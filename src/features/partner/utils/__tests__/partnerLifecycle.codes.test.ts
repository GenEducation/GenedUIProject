import { describe, expect, it } from "vitest";
import {
  ACTION_COPY,
  UNKNOWN_ACTION_COPY,
  actionCopy,
} from "../partnerLifecycle";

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
