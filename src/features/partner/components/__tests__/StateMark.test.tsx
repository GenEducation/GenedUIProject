import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { AuthoringProblemNotice } from "../AuthoringProblemNotice";
import { GenedProblemNote, STATE_MARK, StateChip, chapterState, orderForAttention, stateCounts, countLabel } from "../StateMark";
import { GENED_PROBLEM_COPY } from "../../utils/partnerLifecycle";

const s = (partner_state: string, partner_actions: string[] = []) =>
  ({ partner_state, partner_actions }) as Parameters<typeof chapterState>[0];

describe("chapterState", () => {
  it("tells a stopped chapter apart from one that needs the partner, and a hidden-actions chapter reads as working", () => {
    expect(chapterState(s("needs_you", ["resume"]))).toBe("stopped");
    expect(chapterState(s("needs_you", ["approve_questions", "resume"]))).toBe("needs_you");
    expect(chapterState(s("needs_you", ["prepare_release"]))).toBe("working");
    expect(chapterState(s("working"))).toBe("working");
    expect(chapterState(s("live"))).toBe("live");
    expect(chapterState(s("gened_problem"))).toBe("gened_problem");
    expect(chapterState(s("ready_to_publish", ["publish"]))).toBe("ready_to_publish");
  });
});

describe("StateChip", () => {
  it("names the state with its own mark", () => {
    render(<StateChip subject={s("needs_you", ["resume"])} />);
    expect(screen.getByText("Stopped")).toHaveAttribute("data-chapter-state", "stopped");
  });

  it("shows nothing for a chapter from an older backend, with no partner state", () => {
    const { container } = render(<StateChip subject={{} as Parameters<typeof chapterState>[0]} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("has a label for every state", () => {
    for (const mark of Object.values(STATE_MARK)) expect(mark.label).toBeTruthy();
  });
});

describe("GenEd problem", () => {
  it("is one note, with the same words, wherever it shows", () => {
    const { unmount } = render(<GenedProblemNote />);
    const full = screen.getByRole("status").textContent;
    unmount();
    render(<AuthoringProblemNotice />);
    expect(screen.getByRole("status").textContent).toBe(full);
    expect(full).toContain("Taking longer than expected");
    expect(full).toContain(GENED_PROBLEM_COPY);
  });
});

describe("orderForAttention and stateCounts", () => {
  const list = [
    { id: "live", ...s("live") },
    { id: "work1", ...s("working") },
    { id: "ready", ...s("ready_to_publish", ["publish"]) },
    { id: "need1", ...s("needs_you", ["approve_questions"]) },
    { id: "stop", ...s("needs_you", ["resume"]) },
    { id: "work2", ...s("working") },
    { id: "need2", ...s("needs_you", ["fix_outcomes"]) },
    { id: "problem", ...s("gened_problem") },
  ];

  it("puts what waits on the partner first, keeping the server's order inside each group", () => {
    expect(orderForAttention(list).map((x) => x.id)).toEqual([
      "need1", "need2", "stop", "ready", "work1", "work2", "problem", "live",
    ]);
  });

  it("counts each state in the same order, leaving out states with none", () => {
    expect(stateCounts(list)).toEqual([
      { state: "needs_you", count: 2 },
      { state: "stopped", count: 1 },
      { state: "ready_to_publish", count: 1 },
      { state: "working", count: 2 },
      { state: "gened_problem", count: 1 },
      { state: "live", count: 1 },
    ]);
    expect(stateCounts([s("live")])).toEqual([{ state: "live", count: 1 }]);
    expect(countLabel("needs_you", 2)).toBe("2 need you");
    expect(countLabel("needs_you", 1)).toBe("1 needs you");
    expect(countLabel("gened_problem", 1)).toBe("1 taking longer");
  });
});
