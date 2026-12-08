import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import type { BankReviewPart } from "@/features/partner/types/sources";
import { BankReviewGroups } from "../BankReviewGroups";

/** SYNTHETIC part with one obligation: two recommended, one surplus, one near-duplicate. */
const PART: BankReviewPart = {
  section_key: "s1",
  title: "Part",
  covered: false,
  short: [
    { concept_key: "c1", obligation_key: "o1", statement: "SYNTHETIC o1" },
  ],
  recommended_to_accept: [{ question_id: "a", version: 2 }],
  concepts: [
    {
      concept_key: "c1",
      title: "Concept",
      obligations: [
        {
          obligation_key: "o1",
          statement: "SYNTHETIC o1",
          covered: false,
          recommended: ["a", "b"],
          surplus: ["c"],
          near_duplicates: ["d"],
        },
      ],
    },
  ],
};

describe("BankReviewGroups", () => {
  it("accepts the recommended set and offers refill when short", () => {
    const accept = vi.fn();
    const more = vi.fn();
    render(
      <BankReviewGroups
        part={PART}
        pending={new Set(["a", "b", "c", "d"])}
        renderCard={(id) => <span>card-{id}</span>}
        accepting={false}
        onAcceptRecommended={accept}
        onPrepareMore={more}
        onWriteOwn={vi.fn()}
      />,
    );
    fireEvent.click(screen.getByText(/Accept recommended \(1\)/));
    expect(accept).toHaveBeenCalled();
    fireEvent.click(screen.getByText("Prepare more"));
    expect(more).toHaveBeenCalled();
    expect(screen.getByText(/Still short/)).toBeTruthy();
    expect(screen.getByText("card-a")).toBeTruthy();
    expect(screen.getByText(/2 more/)).toBeTruthy();
  });
});
