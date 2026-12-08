import { describe, it, expect } from "vitest";
import { deviceFixes, fitOf, isNeeded, orderForDevice, refusalAdvice } from "../deviceFix";
import type { BankNode, BankPackage, BankQuestion, DeviceLimits } from "../../../types/sources";

const P = "gened-p4-touch-v1";
const LIMITS: DeviceLimits = { profile: P, formats: { single_choice: { max_options: 6, max_chars: 24, max_stem_chars: 90 } } };

/** SYNTHETIC question; `refusal` undefined means it fits, null-device means an older backend. */
function q(id: string, over: { refusal?: string | null; noDevice?: boolean; section?: string; state?: BankQuestion["state"]; prompt?: string; options?: string[] } = {}): BankQuestion {
  const section = over.section ?? "s1";
  return {
    question_id: id, section_key: section, concept_key: `${section}:c`, state: over.state ?? "draft", version: 1, revision: 1,
    origin: "ai", verification: "solver_agreed", concept_in_chapter: true,
    device: over.noDevice ? undefined : { [P]: over.refusal ? { eligible: false, refusal: over.refusal } : { eligible: true, refusal: null } },
    question: {
      body: { id, section_key: section, concept_key: `${section}:c`, prompt: over.prompt ?? "SYNTHETIC prompt?", answer_kind: "mcq",
              origin: "ai_assisted", options: over.options ?? ["SYNTHETIC a", "SYNTHETIC b"], correct_option_index: 0 },
      meta: { obligation_keys: ["o"], evidence_kind: "recognise", strength: "weak", strength_reason: "SYNTHETIC", family_key: `f-${id}`,
              difficulty: "easy", provenance: "original_curriculum_aligned", source_basis: "SYNTHETIC", verification: "solver_agreed" },
    },
  } as BankQuestion; // prettier-ignore
}

function node(section: string, alternate?: "resilient" | "needs_alternate" | "not_completable"): BankNode {
  return {
    section_key: section, title: `SYNTHETIC ${section}`, quarantined: [], status: "incomplete", reviewable: 0, review_floor: 3,
    draft_ready: false, approved_ready: false, publishable: false,
    concepts: [{ concept_key: `${section}:c`, title: "SYNTHETIC concept", status: "planned", why: null, understanding: null,
                 misconceptions: [], obligations: [], open_slots: [],
                 pool: alternate ? { [P]: { units: 1, clean_path: true, families: 1, strong_families: 0, alternate } } : undefined }],
  } as BankNode; // prettier-ignore
}

const pkg = (questions: BankQuestion[], nodes: BankNode[]): BankPackage =>
  ({ version: "v", findings: [], nodes, questions, runs: [] }) as unknown as BankPackage;

describe("fitOf", () => {
  it("tells fitting, app-only and unknown apart; an activity never counts as app-only", () => {
    expect(fitOf(q("a"))).toBe("fits");
    expect(fitOf(q("b", { refusal: "stem_too_long" }))).toBe("app_only");
    expect(fitOf(q("c", { noDevice: true }))).toBe("unknown");
    expect(fitOf(q("d", { refusal: "activity" }))).toBe("unknown");
  });
});

describe("isNeeded", () => {
  it("is needed while the concept isn't resilient on the device, and optional once it is", () => {
    expect(isNeeded(q("a", { refusal: "stem_too_long" }), node("s1", "needs_alternate"))).toBe(true);
    expect(isNeeded(q("a", { refusal: "stem_too_long" }), node("s1", "resilient"))).toBe(false);
  });
  it("counts as needed when the backend sends no pool to go by", () => {
    expect(isNeeded(q("a", { refusal: "stem_too_long" }), node("s1"))).toBe(true);
  });
});

describe("orderForDevice", () => {
  it("puts what fits first, then what shows in the app only, keeping the order inside each band", () => {
    const items = [q("x", { refusal: "stem_too_long" }), q("a"), q("y", { refusal: "too_many_options" }), q("b")].map((x) => ({ q: x }));
    expect(orderForDevice(items).map((i) => i.q.question_id)).toEqual(["a", "b", "x", "y"]);
  });
});

describe("deviceFixes", () => {
  it("lists accepted questions only, needed before optional, in step order, leaving out kept-app-only ones", () => {
    const accepted = "accepted" as const;
    const bank = pkg(
      [
        q("opt", { refusal: "stem_too_long", section: "s1", state: accepted }),
        q("need2", { refusal: "stem_too_long", section: "s2", state: accepted }),
        q("fits", { section: "s2", state: accepted }),
        q("draft", { refusal: "stem_too_long", section: "s2" }),
        q("gone", { refusal: "stem_too_long", section: "s2", state: "rejected" }),
        q("kept", { refusal: "stem_too_long", section: "s2", state: accepted }),
        q("need1", { refusal: "entry_too_long", section: "s2", state: accepted }),
      ],
      [node("s1", "resilient"), node("s2", "not_completable")],
    );
    const fixes = deviceFixes(bank, new Set(["kept"]));
    expect(fixes.map((f) => [f.q.question_id, f.needed])).toEqual([
      ["need2", true],
      ["need1", true],
      ["opt", false],
    ]);
  });
});

describe("refusalAdvice", () => {
  it("says how long the text is against the device's limit, and offers a shorter version", () => {
    const a = refusalAdvice(q("a", { refusal: "stem_too_long", prompt: "x".repeat(120) }), LIMITS);
    expect(a).toEqual({ how: "shorten", text: "The question text is 120 characters; the device shows up to 90." });
  });
  it("names the longest choice for a long choice", () => {
    const a = refusalAdvice(q("a", { refusal: "entry_too_long", options: ["short", "y".repeat(31)] }), LIMITS);
    expect(a.text).toBe("A choice is 31 characters; the device shows up to 24 per choice.");
    expect(a.how).toBe("shorten");
  });
  it("says how many choices to remove", () => {
    const a = refusalAdvice(q("a", { refusal: "too_many_options", options: Array.from({ length: 8 }, (_, i) => `o${i}`) }), LIMITS);
    expect(a).toEqual({ how: "edit", text: "Remove 2 choices: the device shows at most 6." });
  });
  it("asks Zoovi for a replacement when no edit can make it fit", () => {
    expect(refusalAdvice(q("a", { refusal: "figure_linked" }), LIMITS).how).toBe("replace");
    expect(refusalAdvice(q("a", { refusal: "format_not_declared" }), LIMITS).how).toBe("replace");
  });
});
