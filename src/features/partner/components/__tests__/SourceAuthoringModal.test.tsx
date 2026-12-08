import { describe, it, expect, beforeEach, vi } from "vitest";
import {
  render,
  screen,
  fireEvent,
  waitFor,
  within,
} from "@testing-library/react";
import {
  lastAuthored,
  makeSource,
  sourcesFixture,
} from "@/test/msw/handlers/sources";
import { usePartnerStore } from "@/features/partner/store/usePartnerStore";
import type {
  AuthoringResponse,
  BankPackage,
  BankQuestion,
} from "@/features/partner/types/sources";
import { addedProblem, answerOf } from "../SourceAuthoringModal";
import { ADVANCE_AFTER_MS } from "../review/constants";
import { buildSteps, draftCounts } from "../review/model";

vi.mock("framer-motion", async () =>
  (await import("../visuals/__tests__/framerPassthrough")).framerPassthrough(),
);
vi.mock("../IngestedPdfViewer", () => ({ IngestedPdfViewer: () => null }));

import { SubjectRegistry } from "../SubjectRegistry";

const SID = "synthetic-press-synthetic-book-4-ch2-a";

/** SYNTHETIC: a one-page run whose printed questions were all removed (the Toy Joy shape, ADR 0036). */
const AUTHORING: AuthoringResponse = {
  sections: [
    { key: "2.1", title: "SYNTHETIC section", text: "SYNTHETIC section text." },
  ],
  concepts: [
    {
      key: "2.1:alpha",
      section_key: "2.1",
      title: "SYNTHETIC concept alpha",
      definition: "SYNTHETIC.",
    },
    {
      key: "2.1:beta",
      section_key: "2.1",
      title: "SYNTHETIC concept beta",
      definition: "SYNTHETIC.",
    },
  ],
  removed: [
    {
      item_key: "item-a",
      section_key: "2.1",
      prompt: "SYNTHETIC picture question?",
      reason: "answer_check_disagreed",
      options: ["SYNTHETIC red", "SYNTHETIC blue"],
      run_key: "0",
      needs_concept: false,
    },
    {
      item_key: "item-b",
      section_key: "2.1",
      prompt: "SYNTHETIC open question?",
      reason: "not_machine_scorable",
      options: [],
      run_key: null,
      needs_concept: true,
    },
  ],
  authored: { answers: {}, added: [] },
  authored_at: null,
};

const meta = (verification: BankQuestion["verification"]) => ({
  obligation_keys: ["order"], evidence_kind: "order", strength: "strong" as const, strength_reason: "SYNTHETIC",
  family_key: `fam-${verification}`, difficulty: "medium" as const, provenance: "original_curriculum_aligned" as const,
  source_basis: "SYNTHETIC", verification, distractors: [{ option: "SYNTHETIC 1/8", misconception: "SYNTHETIC bigger denominator" }],
}); // prettier-ignore

function question(
  id: string,
  prompt: string,
  verification: BankQuestion["verification"],
): BankQuestion {
  return {
    question_id: id, section_key: "2.1", concept_key: "2.1:alpha", state: "draft", version: 1, revision: 1, origin: "ai",
    verification, concept_in_chapter: true,
    question: {
      body: { id, section_key: "2.1", concept_key: "2.1:alpha", prompt, answer_kind: "mcq", origin: "ai_assisted",
              options: ["SYNTHETIC 1/3", "SYNTHETIC 1/8", "SYNTHETIC 1/5", "SYNTHETIC 1/4"], correct_option_index: 0,
              explanation: "SYNTHETIC fewer parts, bigger parts" },
      meta: meta(verification),
    },
  }; // prettier-ignore
}

const BANK: BankPackage = {
  version: "a".repeat(64),
  findings: [{ concept_key: "2.1:beta", issue: "SYNTHETIC this concept is not in the section", evidence: "SYNTHETIC", resolution: "quarantined" }],
  nodes: [{
    section_key: "2.1", title: "SYNTHETIC section 2.1", quarantined: ["2.1:beta"], status: "incomplete", reviewable: 1, review_floor: 3, draft_ready: false, approved_ready: false, publishable: false,
    concepts: [{ concept_key: "2.1:alpha", title: "SYNTHETIC alpha", status: "planned", why: null, understanding: "SYNTHETIC", misconceptions: [],
                 obligations: [{ key: "order", statement: "SYNTHETIC order unit fractions", production: false, draft_families: 2,
                                 approved_families: 0, draft_covered: true, approved_covered: false }],
                 open_slots: [{ slot: "2.1:alpha/compare", category: "retries_exhausted", detail: "SYNTHETIC 3 attempts were repaired or dropped.", last_reasons: ["SYNTHETIC ambiguous"] }] },
               { concept_key: "2.1:beta", title: "SYNTHETIC beta", status: "held", why: "SYNTHETIC this concept is not in the section", understanding: null,
                 misconceptions: [], obligations: [], open_slots: [] }],
  }],
  questions: [question("q-checked", "SYNTHETIC which share is biggest?", "solver_agreed"), question("q-doubted", "SYNTHETIC which is smallest?", "needs_partner_check")],
  runs: [{ run_id: "r1", scope: "chapter", section_key: null, state: "ready", spent_usd: 0.1, detail: null, nodes: [], created_at: "2026-11-11T00:00:00Z" }],
  summary: { nodes: 1, questions: 2, accepted: 0, needs_attention: 1, draft_ready_nodes: 0, capability_gap_nodes: 0, incomplete_nodes: 1,
             concepts: { planned: 1, held: 1, not_planned: 0, capability_gap: 0 }, approved_ready_nodes: 0, publishable_nodes: 0, open_issues: 1, authoring: "ready" },
}; // prettier-ignore

beforeEach(() => {
  sourcesFixture.reset(() => [
    makeSource({
      source_id: SID,
      chapter: {
        ordinal: 2,
        title: "SYNTHETIC toy chapter",
        first_pdf_page: 1,
        last_pdf_page: 1,
      },
    }),
  ]);
  sourcesFixture.setAuthoring(SID, AUTHORING);
  usePartnerStore.setState({
    subjects: [],
    subjectFilters: {},
    subjectPagination: { total_count: 0, limit: 20, offset: 0 },
  });
  localStorage.setItem("gened_auth_token", "token-synthetic");
});

async function openAuthoring() {
  render(<SubjectRegistry onUploadClick={vi.fn()} />);
  fireEvent.click(await screen.findByRole("button", { name: "Review questions" }));
  const dialog = await screen.findByRole("dialog");
  await within(dialog).findByRole("navigation", { name: "Lesson steps" });
  return dialog;
}

/** The card in front of the partner in the open step's deck. */
function deckCard(dialog: HTMLElement) {
  return within(within(dialog).getByRole("region", { name: "Questions to decide" })).getByRole("article");
}

/** The rail's group of steps, by its heading. */
function railGroup(dialog: HTMLElement, name: string) {
  const rail = within(dialog).getByRole("navigation", { name: "Lesson steps" });
  return within(rail).getByRole("group", { name });
}

/** A second lesson step, 2.2, shaped like the first. */
function secondStep(questions: BankQuestion[] = []): BankPackage {
  const bank = structuredClone(BANK);
  bank.findings = [];
  bank.nodes[0] = { ...bank.nodes[0], quarantined: [], concepts: [bank.nodes[0].concepts[0]] };
  bank.nodes.push({ ...bank.nodes[0], section_key: "2.2", title: "SYNTHETIC section 2.2" });
  bank.questions.push(...questions.map((q) => ({ ...q, section_key: "2.2" })));
  bank.summary.nodes = 2;
  return bank;
} // prettier-ignore

/** BANK with its one step covered by an accepted question. */
function coveredBank(): BankPackage {
  const covered = structuredClone(BANK);
  covered.findings = [];
  covered.nodes[0] = {
    ...covered.nodes[0], quarantined: [], status: "ready_for_review", reviewable: 3, draft_ready: true, approved_ready: true,
    publishable: true, concepts: [covered.nodes[0].concepts[0]],
  };
  covered.questions[0].state = "accepted";
  covered.questions[1].state = "accepted";
  covered.summary = { ...covered.summary, accepted: 2, approved_ready_nodes: 1, publishable_nodes: 1, incomplete_nodes: 0 };
  return covered;
} // prettier-ignore

describe("A chapter without Zoovi's questions", () => {
  it("offers Review questions instead of a re-run that would end the same way", async () => {
    render(<SubjectRegistry onUploadClick={vi.fn()} />);
    expect(await screen.findByRole("button", { name: "Review questions" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Run ingestion again" })).not.toBeInTheDocument();
  });

  it("answers textbook questions inside their step, saves by itself, then builds the chapter", async () => {
    const dialog = await openAuthoring();
    const build = within(dialog).getByRole("button", { name: "Build the chapter" });
    expect(build).toBeDisabled();
    expect(within(railGroup(dialog, "Needs you")).getByText("2 to answer")).toBeInTheDocument();
    // With nothing of Zoovi's to decide, it opens straight on the textbook questions.
    expect(within(dialog).getByRole("tab", { name: /Textbook\s*2/ })).toHaveAttribute("aria-selected", "true");
    expect(within(dialog).queryByRole("tab", { name: /To do/ })).not.toBeInTheDocument();

    const picture = within(dialog).getByRole("article", { name: "SYNTHETIC picture question?" });
    fireEvent.click(within(picture).getByLabelText("SYNTHETIC blue"));
    const open = within(dialog).getByRole("article", { name: "SYNTHETIC open question?" });
    fireEvent.change(within(open).getByLabelText("Answers to accept (one per line)"), {
      target: { value: "SYNTHETIC one\nSYNTHETIC two" },
    });
    fireEvent.change(within(open).getByLabelText("Concept it checks"), { target: { value: "2.1:beta" } });
    // An answered question stays where it was typed, marked as answered.
    expect(within(picture).getByText("Answered")).toBeInTheDocument();
    expect(within(open).getByText("Answered")).toBeInTheDocument();

    expect(await within(dialog).findByText("Saved")).toBeInTheDocument();
    expect(lastAuthored?.answers).toEqual({
      "item-a": { correct_option_index: 1 },
      "item-b": { accepted_answers: ["SYNTHETIC one", "SYNTHETIC two"], concept_key: "2.1:beta" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Build the chapter" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("saves what is still typed before building, in one click", async () => {
    const dialog = await openAuthoring();
    const picture = within(dialog).getByRole("article", { name: "SYNTHETIC picture question?" });
    fireEvent.click(within(picture).getByLabelText("SYNTHETIC red"));
    // Before the autosave fires: the button saves first, then builds.
    fireEvent.click(within(dialog).getByRole("button", { name: "Build the chapter" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(lastAuthored?.answers).toEqual({ "item-a": { correct_option_index: 0 } });
  });
});

describe("Reviewing Zoovi's questions", () => {
  it("shows one question at a time, verified or to check, and accepts with A", async () => {
    sourcesFixture.setBank(SID, BANK);
    const dialog = await openAuthoring();
    const card = deckCard(dialog);
    expect(card).toHaveAccessibleName("SYNTHETIC which share is biggest?");
    expect(within(card).getByText("Answer verified")).toBeInTheDocument();
    expect(within(dialog).getByText("Question 1 of 2")).toBeInTheDocument();

    fireEvent.keyDown(window, { key: "a" });
    // The card leaving is explained, not silent.
    expect(within(dialog).getByText("Accepted", { selector: "span" })).toBeInTheDocument();
    await waitFor(() => expect(deckCard(dialog)).toHaveAccessibleName("SYNTHETIC which is smallest?"));
    expect(within(deckCard(dialog)).getByText("Please check")).toBeInTheDocument();
    expect(sourcesFixture.getBank(SID)?.questions[0].state).toBe("accepted");
    // The accepted one sits in its own lane, out of the way.
    expect(within(dialog).getByRole("tab", { name: /Accepted\s*1/ })).toBeInTheDocument();
    expect(within(dialog).getByRole("tab", { name: /To do\s*1/ })).toBeInTheDocument();
  });

  it("keeps the textbook questions in their own tab, out of the deck", async () => {
    sourcesFixture.setBank(SID, BANK);
    const dialog = await openAuthoring();
    const todo = within(dialog).getByRole("tabpanel", { name: "To do" });
    expect(within(todo).queryByText("SYNTHETIC picture question?")).not.toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole("tab", { name: /Textbook\s*2/ }));
    const textbook = within(dialog).getByRole("tabpanel", { name: "Textbook" });
    expect(within(textbook).getByRole("article", { name: "SYNTHETIC picture question?" })).toBeInTheDocument();
    expect(within(textbook).getByRole("article", { name: "SYNTHETIC open question?" })).toBeInTheDocument();
  });

  it("rejects with a reason picked in one tap, then lists it under Rejected", async () => {
    sourcesFixture.setBank(SID, BANK);
    const dialog = await openAuthoring();
    fireEvent.keyDown(window, { key: "r" });
    const reject = within(dialog).getByRole("button", { name: "Reject question" });
    expect(reject).toBeDisabled(); // a reason first
    fireEvent.click(within(dialog).getByRole("radio", { name: "More than one answer could be right" }));
    fireEvent.click(reject);
    await waitFor(() =>
      expect(sourcesFixture.getBank(SID)?.questions[0].state).toBe("rejected"),
    );
    fireEvent.click(await within(dialog).findByRole("tab", { name: /Rejected\s*1/ }));
    expect(
      within(within(dialog).getByRole("tabpanel", { name: "Rejected" })).getByText("SYNTHETIC which share is biggest?"),
    ).toBeInTheDocument();
  });

  it("accepts the verified ones in bulk and leaves the doubted one to decide", async () => {
    const bank = structuredClone(BANK);
    bank.questions.push(question("q-third", "SYNTHETIC a third?", "machine_verified"));
    sourcesFixture.setBank(SID, bank);
    const dialog = await openAuthoring();
    fireEvent.click(within(dialog).getByRole("button", { name: "Accept all 2 verified" }));
    await waitFor(() => expect(deckCard(dialog)).toHaveAccessibleName("SYNTHETIC which is smallest?"));
    expect(sourcesFixture.getBank(SID)?.questions.find((q) => q.question_id === "q-doubted")?.state).toBe("draft");
  });

  it("refuses a decision made on a question that changed meanwhile", async () => {
    sourcesFixture.setBank(SID, BANK);
    const dialog = await openAuthoring();
    sourcesFixture.getBank(SID)!.questions[0].version = 7; // another reviewer changed it
    fireEvent.click(within(deckCard(dialog)).getByRole("button", { name: /Accept/ }));
    expect(await within(dialog).findByText(/changed since you opened it/)).toBeInTheDocument();
    expect(sourcesFixture.getBank(SID)?.questions[0].state).toBe("draft");
  });

  it("says what is still missing once nothing is left to decide, with the button that fixes it", async () => {
    const bank = structuredClone(BANK);
    bank.questions = [];
    bank.actions = [{ section_key: "2.1", title: "SYNTHETIC section 2.1", actions: [
      { kind: "add_question", concept_key: "2.1:alpha", concept: "SYNTHETIC alpha", obligation_key: "order", needed: 2,
        detail: "SYNTHETIC order unit fractions" },
      { kind: "keep_concept", concept_key: "2.1:beta", concept: "SYNTHETIC beta", detail: "SYNTHETIC not in the section" },
    ] }]; // prettier-ignore
    sourcesFixture.setBank(SID, bank);
    const dialog = await openAuthoring();
    const missing = within(dialog).getByRole("region", { name: "Still missing" });
    expect(within(missing).getByText("SYNTHETIC order unit fractions")).toBeInTheDocument();
    expect(within(missing).getByText("Needs 2 more questions")).toBeInTheDocument();
    expect(within(missing).getByRole("button", { name: "Keep it" })).toBeInTheDocument();
    fireEvent.click(within(missing).getByRole("button", { name: "Write one" }));
    const form = within(dialog).getByRole("form", { name: "Write a question" });
    // The goal fixes where the question belongs: no step or concept to pick.
    expect(within(form).queryByLabelText("Concept it checks")).not.toBeInTheDocument();
    expect(within(railGroup(dialog, "Needs you")).getByText("Needs 2 questions")).toBeInTheDocument();
  });
});

describe("Where each step stands", () => {
  it("groups the steps by who they wait on, and keeps a step Zoovi is writing closed", async () => {
    const bank = secondStep();
    bank.runs = [{ run_id: "r2", scope: "node", section_key: "2.2", state: "running", spent_usd: 0, detail: null, nodes: [],
                   created_at: new Date().toISOString() }]; // prettier-ignore
    sourcesFixture.setBank(SID, bank);
    const dialog = await openAuthoring();
    expect(within(railGroup(dialog, "Needs you")).getByRole("button", { name: /SYNTHETIC section 2\.1/ })).toHaveAttribute(
      "aria-current",
      "step",
    );
    expect(
      within(railGroup(dialog, "Zoovi is writing")).getByRole("button", { name: /SYNTHETIC section 2\.2/ }),
    ).toBeDisabled();
  });

  it("marks a question that arrives mid-review as New", async () => {
    sourcesFixture.setBank(SID, BANK);
    const dialog = await openAuthoring();
    sourcesFixture.getBank(SID)!.questions.push(question("q-new", "SYNTHETIC brand new?", "solver_agreed"));
    fireEvent.keyDown(window, { key: "a" });
    await waitFor(() => expect(deckCard(dialog)).toHaveAccessibleName("SYNTHETIC which is smallest?"));
    fireEvent.keyDown(window, { key: "ArrowRight" });
    const fresh = deckCard(dialog);
    expect(fresh).toHaveAccessibleName("SYNTHETIC brand new?");
    expect(within(fresh).getByText("New")).toBeInTheDocument();
    // Same family as one already accepted: it won't count as a different question.
    expect(within(fresh).getByText("Another version")).toBeInTheDocument();
    // The rail says which step it landed in.
    expect(within(railGroup(dialog, "Needs you")).getByText("1 new")).toBeInTheDocument();
  });

  it("says the step is done, then opens the next one that needs the partner", async () => {
    sourcesFixture.setBank(SID, secondStep([question("q-two", "SYNTHETIC step two question?", "solver_agreed")]));
    const dialog = await openAuthoring();
    Object.assign(sourcesFixture.getBank(SID)!.nodes[0], { approved_ready: true, publishable: true, status: "ready_for_review" });
    sourcesFixture.getBank(SID)!.questions[1].state = "accepted";
    fireEvent.keyDown(window, { key: "a" });
    expect(await within(dialog).findByText(/Step 1 done\. Opening step 2/)).toBeInTheDocument();
    await waitFor(
      () => expect(deckCard(dialog)).toHaveAccessibleName("SYNTHETIC step two question?"),
      { timeout: ADVANCE_AFTER_MS + 1500 },
    );
    expect(within(railGroup(dialog, "Done")).getByText(/Done/)).toBeInTheDocument();
  }); // prettier-ignore
});

describe("Finishing", () => {
  it("keeps Approve & build closed until every step is done", async () => {
    sourcesFixture.setBank(SID, BANK);
    const dialog = await openAuthoring();
    expect(within(dialog).getByRole("button", { name: "Approve & build" })).toBeDisabled();
  });

  it("opens on the finish screen once every step is done, and approves in one click", async () => {
    sourcesFixture.setBank(SID, coveredBank());
    const dialog = await openAuthoring();
    const finish = within(dialog).getByRole("region", { name: "Finish" });
    expect(within(finish).getByText("All 1 steps are done")).toBeInTheDocument();
    fireEvent.click(within(finish).getByRole("button", { name: "Approve & build" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(sourcesFixture.getBank(SID)?.approval?.approved).toBe(true);
  });

  it("says a current approval holds instead of asking for it again", async () => {
    sourcesFixture.setBank(SID, {
      ...coveredBank(),
      approval: { approved: true, coverage_ready: true, approved_at: "2026-11-13T07:47:15Z" },
    });
    const dialog = await openAuthoring();
    expect(within(within(dialog).getByRole("region", { name: "Finish" })).getByText("Approved")).toBeInTheDocument();
    expect(within(dialog).queryByRole("button", { name: "Approve & build" })).not.toBeInTheDocument();
  });

  it("asks again, and says why, when a change voided the approval", async () => {
    sourcesFixture.setBank(SID, {
      ...coveredBank(),
      approval: { approved: false, coverage_ready: false, approved_at: "2026-11-13T07:47:15Z" },
    });
    const dialog = await openAuthoring();
    expect(within(dialog).getByText(/changed questions after your last approval/)).toBeInTheDocument();
    expect(within(dialog).getAllByRole("button", { name: "Approve & build" })[0]).toBeEnabled();
  });
});

describe("Background stays out of the way", () => {
  it("puts reading issues and GenEd problems in Activity, not in the step", async () => {
    sourcesFixture.setBank(SID, BANK);
    const dialog = await openAuthoring();
    expect(within(dialog).queryByText("SYNTHETIC this concept is not in the section")).not.toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole("button", { name: /Activity/ }));
    const drawer = within(dialog).getByRole("complementary", { name: "Activity" });
    expect(within(drawer).getByText("SYNTHETIC this concept is not in the section")).toBeInTheDocument();
  });

  it("builds steps from the package and the textbook work together", () => {
    const steps = buildSteps({
      pkg: BANK,
      authoring: AUTHORING,
      work: { answers: {}, added: [], removedKeys: new Set(), pictureChoices: {} },
      fresh: new Set(),
      generating: new Set(),
      queued: false,
    });
    expect(steps).toHaveLength(1);
    expect(steps[0]).toMatchObject({ group: "needs", need: "2 to decide", optionalLeft: 2 });
    expect(steps[0].todo.map((t) => t.id)).toEqual(["q-checked", "q-doubted"]);
    expect(steps[0].optional.map((t) => t.id)).toEqual(["item-a", "item-b"]);
  });

  it("says which drafts count towards the step and which repeat a family it has", () => {
    const a = question("a", "SYNTHETIC a", "solver_agreed");
    const b = question("b", "SYNTHETIC b", "solver_agreed"); // same family as a
    const c = question("c", "SYNTHETIC c", "needs_partner_check");
    const counts = draftCounts([a, b, c]);
    expect(counts.get("a")).toBe("counts");
    expect(counts.get("b")).toBe("repeat");
    expect(counts.get("c")).toBe("counts");
    expect(draftCounts([{ ...b, state: "accepted" }, a]).get("a")).toBe("repeat");
  });
});

describe("Key rules", () => {
  const removed = AUTHORING.removed[1];
  it("needs a concept when the run tied the question to none", () => {
    expect(
      answerOf(removed, { kind: "words", value: "x", concept: "" }),
    ).toBeNull();
    expect(
      answerOf(removed, { kind: "numeric", value: " 4 ", concept: "2.1:beta" }),
    ).toEqual({ expected_numeric: "4", concept_key: "2.1:beta" });
  });

  it("rejects a multiple-choice question without two different choices", () => {
    const q = {
      id: "a",
      section_key: "2.1",
      concept_key: "2.1:alpha",
      prompt: "SYNTHETIC?",
      answer_kind: "mcq" as const,
      origin: "partner" as const,
    };
    expect(
      addedProblem({ ...q, options: ["x", "x"], correct_option_index: 0 }),
    ).toMatch(/two different/);
    expect(addedProblem({ ...q, options: ["x", "y"] })).toMatch(
      /correct choice/,
    );
    expect(
      addedProblem({ ...q, options: ["x", "y"], correct_option_index: 1 }),
    ).toBeNull();
  });
});

describe("Question formats (backend ADR 0045)", () => {
  it("accepts a blank marked as ___ or as Zoovi's numbered [1], once per answer", async () => {
    const { formatProblem } = await import("../QuestionFormats");
    const blanks = (prompt: string, answers: string[]) =>
      formatProblem({
        id: "q",
        section_key: "2.1",
        concept_key: "2.1:alpha",
        origin: "ai_assisted",
        answer_kind: "blanks",
        prompt,
        blank_answers: answers.map((a) => [a]),
        word_bank: [...answers, "SYNTHETIC x", "SYNTHETIC y", "SYNTHETIC z"],
      });
    expect(
      blanks("SYNTHETIC Maya plays chess, [1] Leo.", ["unlike"]),
    ).toBeNull();
    expect(
      blanks("SYNTHETIC Maya plays chess, ___ Leo.", ["unlike"]),
    ).toBeNull();
    expect(blanks("SYNTHETIC [1] and [2].", ["a", "b"])).toBeNull();
    expect(blanks("SYNTHETIC no blank here.", ["unlike"])).toMatch(
      /Mark the blank/,
    );
    expect(blanks("SYNTHETIC only [1].", ["a", "b"])).toMatch(
      /each of the 2 blanks/,
    );
  });

  it("builds each non-typing format's key from what the partner wrote, and marks typed formats", async () => {
    const { keyFields, needsKeyboard, textsOf, formatProblem } =
      await import("../QuestionFormats");
    const base = {
      id: "q",
      section_key: "2.1",
      concept_key: "2.1:alpha",
      prompt: "SYNTHETIC ___ question",
      origin: "partner" as const,
    };
    const t = textsOf({ ...base, answer_kind: "mcq" });
    const order = {
      ...base,
      answer_kind: "sequence" as const,
      ...keyFields("sequence", { ...t, order: "a\nb\nc" }),
    };
    expect(order).toMatchObject({
      sequence_entries: ["a", "b", "c"],
      correct_order: [0, 1, 2],
    });
    expect(formatProblem(order)).toBeNull();
    const pairs = {
      ...base,
      answer_kind: "matching" as const,
      ...keyFields("matching", {
        ...t,
        pairs: "1/2 = half\n1/4 = quarter\n3/4 = three quarters",
      }),
    };
    expect(pairs.match_pairs).toHaveLength(3);
    const line = {
      ...base,
      answer_kind: "numeric" as const,
      ...keyFields("numeric", {
        ...t,
        number: "3/4",
        line: { on: true, min: "0", max: "1", step: "1/4" },
      }),
    };
    expect(line.entry).toEqual({
      mode: "number_line",
      min: "0",
      max: "1",
      step: "1/4",
    });
    expect(needsKeyboard(line)).toBe(false);
    expect(
      needsKeyboard({ ...base, answer_kind: "numeric", expected_numeric: "3" }),
    ).toBe(true);
    expect(
      needsKeyboard({
        ...base,
        answer_kind: "string_set",
        accepted_answers: ["x"],
      }),
    ).toBe(true);
  });
});
