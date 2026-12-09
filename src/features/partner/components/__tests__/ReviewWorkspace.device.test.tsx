import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen, fireEvent, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { server } from "@/test/msw/server";
import type { BankPackage, BankQuestion } from "@/features/partner/types/sources";

vi.mock("framer-motion", async () =>
  (await import("../visuals/__tests__/framerPassthrough")).framerPassthrough(),
);

import { ReviewWorkspace } from "../review/ReviewWorkspace";

const P = "gened-p4-touch-v1";
const LONG = "SYNTHETIC: a question written far too long for the small screen of the Zoovi device, so it is refused there?";

function q(id: string, prompt: string, fits: boolean): BankQuestion {
  return {
    question_id: id, section_key: "s1", concept_key: "s1:c", state: "draft", version: 1, revision: 1, origin: "ai",
    verification: "solver_agreed", concept_in_chapter: true,
    device: { [P]: fits ? { eligible: true, refusal: null } : { eligible: false, refusal: "stem_too_long" } },
    question: {
      body: { id, section_key: "s1", concept_key: "s1:c", prompt, answer_kind: "mcq", origin: "ai_assisted",
              options: ["SYNTHETIC yes", "SYNTHETIC no"], correct_option_index: 0 },
      meta: { obligation_keys: ["o"], evidence_kind: "recognise", strength: "weak", strength_reason: "SYNTHETIC", family_key: `f-${id}`,
              difficulty: "easy", provenance: "original_curriculum_aligned", source_basis: "SYNTHETIC", verification: "solver_agreed" },
    },
  } as BankQuestion; // prettier-ignore
}

/** SYNTHETIC bank: one step whose concept can't be finished on the device, a fitting draft and a too-long one. */
let bank: BankPackage;
let seen: { method: string; path: string; body: unknown }[];

beforeEach(() => {
  seen = [];
  bank = {
    version: "v1", findings: [], runs: [], actions: [],
    device_limits: { profile: P, formats: { single_choice: { max_options: 6, max_chars: 24, max_stem_chars: 90 } } },
    nodes: [{
      section_key: "s1", title: "SYNTHETIC step", quarantined: [], status: "incomplete", reviewable: 0, review_floor: 3,
      draft_ready: false, approved_ready: false, publishable: false,
      concepts: [{ concept_key: "s1:c", title: "SYNTHETIC concept", status: "planned", why: null, understanding: null, misconceptions: [],
                   obligations: [], open_slots: [],
                   pool: { [P]: { units: 1, clean_path: true, families: 1, strong_families: 0, alternate: "not_completable" } } }],
    }],
    questions: [q("long", LONG, false), q("fit", "SYNTHETIC: a question that fits?", true)],
    summary: { nodes: 1, questions: 2, accepted: 0, needs_attention: 0, draft_ready_nodes: 0, capability_gap_nodes: 0, incomplete_nodes: 1,
               concepts: {}, publishable_nodes: 0, open_issues: 0, authoring: null },
  } as unknown as BankPackage; // prettier-ignore
  const log = async (request: Request) =>
    seen.push({ method: request.method, path: new URL(request.url).pathname, body: request.method === "GET" ? null : await request.clone().json() });
  server.use(
    http.get("*/v1/sources/:id/bank", () => HttpResponse.json(bank)),
    http.get("*/v1/sources/:id/authoring", () =>
      HttpResponse.json({ sections: [], concepts: [], removed: [], printed: [], authored: { answers: {}, added: [] }, authored_at: null }),
    ),
    http.post("*/v1/sources/:id/bank/questions/:qid/shorten", async ({ request, params }) => {
      await log(request);
      return HttpResponse.json({ question_id: params.qid, version: 1, profile: P, refusal: "stem_too_long",
                                 prompt: "SYNTHETIC: a shorter question?", options: null });
    }),
    http.put("*/v1/sources/:id/bank/questions/:qid", async ({ request, params }) => {
      await log(request);
      const sent = (await request.clone().json()) as { question: BankQuestion["question"] };
      bank = { ...bank, questions: bank.questions.map((x) => x.question_id === params.qid
        ? { ...x, state: "draft", version: x.version + 1, question: sent.question, device: { [P]: { eligible: true, refusal: null } } } : x) };
      return HttpResponse.json(bank);
    }),
    http.post("*/v1/sources/:id/bank/questions/:qid/accept", async ({ request, params }) => {
      await log(request);
      bank = { ...bank, questions: bank.questions.map((x) => (x.question_id === params.qid ? { ...x, state: "accepted", version: x.version + 1 } : x)) };
      return HttpResponse.json(bank);
    }),
  ); // prettier-ignore
});

function open() {
  render(
    <ReviewWorkspace sourceId="src-1" title="SYNTHETIC chapter" onClose={vi.fn()} onSaved={vi.fn()} />,
  );
}

/** Accept the too-long draft as it is (it sits behind the fitting one). */
async function acceptLong() {
  fireEvent.click(await screen.findByRole("button", { name: "Next question" }));
  fireEvent.click(await screen.findByRole("button", { name: "Accept as it is" }));
  await waitFor(() => expect(seen.some((r) => r.path.endsWith("/long/accept"))).toBe(true));
}

describe("Review questions — the Zoovi device", () => {
  it("moves back and forth between fixes, and jumps to one from its dot", async () => {
    const LONG2 = `${LONG} SYNTHETIC second.`;
    bank = {
      ...bank,
      questions: [
        { ...q("long", LONG, false), state: "accepted" },
        { ...q("long2", LONG2, false), state: "accepted" },
      ],
    };
    open();
    fireEvent.click(await screen.findByRole("button", { name: /Fix them/ }));
    const run = await screen.findByRole("region", { name: "Device fixes" });
    const card = () => within(run).getByRole("article").getAttribute("aria-label");
    expect(within(run).getByText("Fix 1 of 2")).toBeTruthy();
    expect(card()).toBe(LONG);
    expect((within(run).getByRole("button", { name: "Previous fix" }) as HTMLButtonElement).disabled).toBe(true);

    fireEvent.click(within(run).getByRole("button", { name: "Next fix" }));
    expect(within(run).getByText("Fix 2 of 2")).toBeTruthy();
    expect(card()).toBe(LONG2);
    expect((within(run).getByRole("button", { name: "Next fix" }) as HTMLButtonElement).disabled).toBe(true);

    fireEvent.click(within(run).getByRole("button", { name: "Previous fix" }));
    expect(card()).toBe(LONG);
    fireEvent.click(within(run).getByRole("button", { name: "Go to fix 2" }));
    expect(card()).toBe(LONG2);
  });

  it("never offers a second request while Zoovi is writing for the step, and a refused one reads as already asked", async () => {
    const PICTURE = "SYNTHETIC: a question with a picture the device cannot show?";
    const withFigure = (id: string, prompt: string) => ({
      ...q(id, prompt, false),
      state: "accepted" as const,
      device: { [P]: { eligible: false, refusal: "figure_linked" } },
    });
    bank = { ...bank, questions: [withFigure("pic1", PICTURE), withFigure("pic2", `${PICTURE} SYNTHETIC two`)] };
    let refills = 0;
    server.use(
      http.post("*/v1/sources/:id/bank/refill", () => {
        refills += 1;
        // The backend's answer when the step already has an open request.
        if (refills > 1)
          return HttpResponse.json(
            { error_code: "conflict", message: "More questions are already being prepared for this part." },
            { status: 409 },
          );
        bank = { ...bank, runs: [{ run_id: "r1", state: "queued", section_key: "s1", created_at: new Date().toISOString() }] } as unknown as BankPackage;
        return HttpResponse.json(bank);
      }),
    ); // prettier-ignore
    open();
    fireEvent.click(await screen.findByRole("button", { name: /Fix them/ }));
    const run = await screen.findByRole("region", { name: "Device fixes" });
    fireEvent.click(await within(run).findByRole("button", { name: "Ask Zoovi for a device-ready one" }));
    expect(await within(run).findByText(/Zoovi is writing a device-ready one/)).toBeTruthy();

    // The other fix in the same step: no button to press again, just where things stand.
    fireEvent.click(within(run).getByRole("button", { name: "Next fix" }));
    expect(await within(run).findByText(/Zoovi is already writing new questions for this step/)).toBeTruthy();
    expect(within(run).queryByRole("button", { name: "Ask Zoovi for a device-ready one" })).toBeNull();
    expect(screen.queryByText("More questions are already being prepared for this part.")).toBeNull();
    expect(refills).toBe(1);
  });

  it("a request refused because Zoovi is already writing (asked elsewhere) is not an error", async () => {
    bank = {
      ...bank,
      questions: [{ ...q("pic1", "SYNTHETIC: a picture question?", false), state: "accepted",
                    device: { [P]: { eligible: false, refusal: "figure_linked" } } }],
    } as BankPackage; // prettier-ignore
    server.use(
      http.post("*/v1/sources/:id/bank/refill", () => {
        // Another tab asked a moment ago: the backend has the open request this view hasn't seen yet.
        bank = { ...bank, runs: [{ run_id: "r1", state: "queued", section_key: "s1", created_at: new Date().toISOString() }] } as unknown as BankPackage;
        return HttpResponse.json(
          { error_code: "conflict", message: "More questions are already being prepared for this part." },
          { status: 409 },
        );
      }),
    ); // prettier-ignore
    open();
    fireEvent.click(await screen.findByRole("button", { name: /Fix it/ }));
    const run = await screen.findByRole("region", { name: "Device fixes" });
    fireEvent.click(await within(run).findByRole("button", { name: "Ask Zoovi for a device-ready one" }));
    expect(await within(run).findByText(/Zoovi is writing a device-ready one/)).toBeTruthy();
    expect(screen.queryByText("More questions are already being prepared for this part.")).toBeNull();
  });

  it("moves between fixes with the arrow keys, never while typing, and keeps focus on the fix", async () => {
    const LONG2 = `${LONG} SYNTHETIC second.`;
    bank = {
      ...bank,
      questions: [
        { ...q("long", LONG, false), state: "accepted" },
        { ...q("long2", LONG2, false), state: "accepted" },
      ],
    };
    open();
    fireEvent.click(await screen.findByRole("button", { name: /Fix them/ }));
    const run = await screen.findByRole("region", { name: "Device fixes" });
    const card = () => within(run).getByRole("article");

    fireEvent.keyDown(window, { key: "ArrowRight" });
    expect(card().getAttribute("aria-label")).toBe(LONG2);
    fireEvent.keyDown(window, { key: "ArrowLeft" });
    expect(card().getAttribute("aria-label")).toBe(LONG);

    // A key typed in a field stays in the field.
    const field = document.createElement("input");
    document.body.appendChild(field);
    fireEvent.keyDown(field, { key: "ArrowRight" });
    expect(card().getAttribute("aria-label")).toBe(LONG);
    field.remove();

    // Next from the keyboard on the last move: the button goes disabled, so focus lands on the new fix, not the page.
    const nextBtn = within(run).getByRole("button", { name: "Next fix" });
    nextBtn.focus();
    fireEvent.click(nextBtn);
    await waitFor(() => expect(document.activeElement).toBe(card()));
    expect(card().getAttribute("aria-label")).toBe(LONG2);
  });

  it("offers the fix on the draft itself: one click shortens it and accepts it, and the chapter never needs warning", async () => {
    open();
    // The fitting question is the card in front, though the backend listed the too-long one first.
    const front = await screen.findByRole("article");
    expect(front.getAttribute("aria-label")).toBe("SYNTHETIC: a question that fits?");
    fireEvent.click(screen.getByRole("button", { name: "Next question" }));

    const fix = await screen.findByRole("region", { name: "Fix for the Zoovi device" });
    expect(within(fix).getByText(/The question text is \d+ characters; the device shows up to 90\./)).toBeTruthy();
    // Accepting it as it is stays a choice.
    expect(screen.getByRole("button", { name: "Accept as it is" })).toBeTruthy();
    fireEvent.click(await within(fix).findByRole("button", { name: /Use shorter version & accept/ }));

    await waitFor(() => expect(seen.some((r) => r.path.endsWith("/long/accept"))).toBe(true));
    const edit = seen.find((r) => r.method === "PUT");
    expect((edit?.body as { question: { body: { prompt: string } } }).question.body.prompt).toBe("SYNTHETIC: a shorter question?");
    expect(seen.find((r) => r.path.endsWith("/long/accept"))?.body).toMatchObject({ version: 2 });
    expect(screen.queryByText(/keeps this chapter off the Zoovi device/)).toBeNull();
  });

  it("warns once it's accepted, with the shorter version ready: one click uses it and keeps it accepted", async () => {
    open();
    await acceptLong();
    expect(await screen.findByText(/1 question keeps this chapter off the Zoovi device/)).toBeTruthy();
    expect(screen.getAllByTitle("1 question needs a fix for the Zoovi device").length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole("button", { name: /Fix it/ }));
    expect(await screen.findByText("Fix 1 of 1")).toBeTruthy();
    expect(screen.getByText(/The question text is \d+ characters; the device shows up to 90\./)).toBeTruthy();
    // Fetched without asking, and shown as Before → After.
    fireEvent.click(await screen.findByRole("button", { name: /Use shorter version & accept/ }));

    await screen.findByRole("heading", { name: "Chapter is device-ready" });
    const edit = seen.find((r) => r.method === "PUT");
    expect((edit?.body as { question: { body: { prompt: string } } }).question.body.prompt).toBe("SYNTHETIC: a shorter question?");
    // The edit made it a draft again (version 3); it is accepted again at once.
    const accepts = seen.filter((r) => r.path.endsWith("/long/accept"));
    expect(accepts.at(-1)?.body).toMatchObject({ version: 3 });
    await waitFor(() => expect(screen.queryByText(/keeps this chapter off the Zoovi device/)).toBeNull());
  });

  it("keeping it app-only is a decision: the warning stops, and the run says the chapter isn't device-ready", async () => {
    open();
    await acceptLong();
    fireEvent.click(await screen.findByRole("button", { name: /Fix it/ }));
    fireEvent.click(await screen.findByRole("button", { name: "Keep app-only" }));
    expect(await screen.findByRole("heading", { name: "Device fixes done" })).toBeTruthy();
    expect(screen.queryByText(/keeps this chapter off the Zoovi device/)).toBeNull();
  });
});
