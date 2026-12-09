import { describe, it, expect } from "vitest";
import {
  NO_ANSWERS,
  decisionsOf,
  keepsAnOutcome,
  leftToDecide,
  parsePages,
  rereads,
  topicChoice,
  type OutcomeAnswers,
} from "../outcomeDecisions";
import type { OutcomeCheck } from "../../types/sources";

/** SYNTHETIC check: one outcome found, one not found, three topics (two in one section), one section. */
const CHECK: OutcomeCheck = {
  pending: true,
  found: [{ lo_code: "LO-F", name: "SYNTHETIC found", page: 2, quote: "SYNTHETIC", concept: "c" }],
  not_found: [{ lo_code: "LO-N", name: "SYNTHETIC missing", reason: "SYNTHETIC", kept_pages: [], still_not_found: false }],
  also_taught: [
    { key: "s1:a", title: "SYNTHETIC a", section_key: "s1", suggested_lo_code: "LO-S", supporting: false },
    { key: "s2:b", title: "SYNTHETIC b", section_key: "s2", suggested_lo_code: null, supporting: false },
    { key: "s2:c", title: "SYNTHETIC c", section_key: "s2", suggested_lo_code: null, supporting: false },
  ],
  supporting_sections: [{ section_key: "s2", title: "SYNTHETIC section", concept_keys: ["s2:b", "s2:c"], choice: null }],
};
const CURRENT = ["LO-F", "LO-N"];
const with_ = (over: Partial<OutcomeAnswers>): OutcomeAnswers => ({ ...NO_ANSWERS, ...over });

describe("leftToDecide", () => {
  it("counts every unanswered item, and nothing once all are answered", () => {
    expect(leftToDecide(CHECK, NO_ANSWERS)).toEqual({ notFound: 1, topics: 3, sections: 1, total: 5 });
    const all = with_({
      notFound: { "LO-N": "remove" },
      topics: { "s1:a": "add" },
      sections: { s2: "supporting_reading" },
    });
    expect(leftToDecide(CHECK, all).total).toBe(0);
  });

  it("a kept outcome counts only once a page is named", () => {
    expect(leftToDecide(CHECK, with_({ notFound: { "LO-N": "keep" } })).notFound).toBe(1);
    expect(leftToDecide(CHECK, with_({ notFound: { "LO-N": "keep" }, pages: { "LO-N": "3, 5" } })).notFound).toBe(0);
  });

  it("a section is answered by its topics: keeping both as taught settles it", () => {
    const a = with_({ topics: { "s2:b": "supporting", "s2:c": "supporting" } });
    expect(leftToDecide(CHECK, a).sections).toBe(0);
  });
});

describe("a section kept as background reading", () => {
  it("settles its topics, unless one was answered on its own", () => {
    const a = with_({ sections: { s2: "supporting_reading" }, topics: { "s2:c": "add" } });
    expect(topicChoice(CHECK, a, "s2:b")).toBe("supporting");
    expect(topicChoice(CHECK, a, "s2:c")).toBe("add");
  });
});

describe("decisionsOf", () => {
  it("sends the backend's fields, with a section of all-taught topics sent as reading", () => {
    const d = decisionsOf(
      CHECK,
      with_({
        notFound: { "LO-N": "keep" },
        pages: { "LO-N": "5, 3, 5" },
        topics: { "s1:a": "add", "s2:b": "supporting", "s2:c": "supporting" },
      }),
    );
    expect(d).toEqual({
      remove: [],
      keep: [{ lo_code: "LO-N", pages: [3, 5] }],
      add: ["LO-S"],
      supporting: ["s2:b", "s2:c"],
      sections: [{ section_key: "s2", choice: "supporting_reading" }],
    });
  });
});

describe("rereads and keepsAnOutcome", () => {
  it("re-reads when outcomes or pages change; goes straight on when only topics are kept as taught", () => {
    const quiet = decisionsOf(CHECK, with_({ topics: { "s1:a": "supporting" } }));
    const onlySupporting = { ...quiet, sections: [] };
    expect(rereads(CHECK, onlySupporting, CURRENT)).toBe(false);
    expect(rereads(CHECK, decisionsOf(CHECK, with_({ notFound: { "LO-N": "remove" } })), CURRENT)).toBe(true);
    expect(rereads(CHECK, decisionsOf(CHECK, with_({ topics: { "s1:a": "add" } })), CURRENT)).toBe(true);
    expect(rereads(CHECK, decisionsOf(CHECK, with_({ sections: { s2: "supporting_reading" } })), CURRENT)).toBe(true);
  });

  it("refuses to remove the last outcome", () => {
    const d = decisionsOf(CHECK, with_({ notFound: { "LO-N": "remove" } }));
    expect(keepsAnOutcome(d, ["LO-N"])).toBe(false);
    expect(keepsAnOutcome(d, CURRENT)).toBe(true);
    expect(keepsAnOutcome({ ...d, add: ["LO-S"] }, ["LO-N"])).toBe(true);
  });
});

describe("parsePages", () => {
  it("reads a page list", () => {
    expect(parsePages("5, 3 3,x 0")).toEqual([3, 5]);
  });
});
