import { describe, it, expect } from "vitest";
import type { GuardianStatus } from "@/features/student/services/studentService";
import { pickNeedsYou, setupSteps } from "../profilePriority";

const g = (state: GuardianStatus["state"]) => ({ state }) as GuardianStatus;
const schoolDone = { schoolLoading: false, schoolConnected: true, schoolPending: false };
const noSchool = { schoolLoading: false, schoolConnected: false, schoolPending: false };

describe("pickNeedsYou: the one profile card waiting on the student", () => {
  it.each(["email_unverified", "no_parent_email", "declined"] as const)(
    "puts the guardian first when the next step is the student's (%s)",
    (state) => {
      expect(pickNeedsYou({ guardian: g(state), ...noSchool })).toBe("guardian");
    },
  );

  it.each(["awaiting_parent_confirmation", "awaiting_parent_registration", "linked"] as const)(
    "never nags about the guardian when it's the parent's move or done (%s)",
    (state) => {
      expect(pickNeedsYou({ guardian: g(state), ...schoolDone })).toBeNull();
    },
  );

  it("then the school, when none is connected or asked for", () => {
    expect(pickNeedsYou({ guardian: g("linked"), ...noSchool })).toBe("school");
  });

  it("not the school while it loads, or once a request is pending", () => {
    expect(pickNeedsYou({ guardian: g("linked"), ...noSchool, schoolLoading: true })).toBeNull();
    expect(pickNeedsYou({ guardian: g("linked"), ...noSchool, schoolPending: true })).toBeNull();
  });

  it("nothing when the guardian status is unknown, so no card jumps in a moment later", () => {
    expect(pickNeedsYou({ guardian: null, ...noSchool })).toBeNull();
  });
});

describe("setupSteps: the header's setup meter", () => {
  const base = { guardian: g("linked"), schoolLoading: false, schoolConnected: true, schoolPending: false, bots: 0 };

  it("counts the guardian and the school; the bot shows as optional and doesn't count", () => {
    const s = setupSteps(base)!;
    expect(s).toMatchObject({ done: 2, total: 2 });
    expect(s.steps.find((x) => x.key === "bot")?.state).toBe("optional");
  });

  it("a paired bot counts as done", () => {
    const s = setupSteps({ ...base, bots: 1 })!;
    expect(s).toMatchObject({ done: 3, total: 3 });
  });

  it("waiting on a parent or a school is not done yet", () => {
    const s = setupSteps({ ...base, guardian: g("awaiting_parent_confirmation"), schoolConnected: false, schoolPending: true })!;
    expect(s.done).toBe(0);
    expect(s.steps.map((x) => x.state)).toEqual(["waiting", "waiting", "optional"]);
  });

  it("nothing to do yet means to do", () => {
    const s = setupSteps({ ...base, guardian: g("email_unverified"), schoolConnected: false })!;
    expect(s.steps.slice(0, 2).map((x) => x.state)).toEqual(["todo", "todo"]);
  });

  it("is withheld while the guardian or the school is loading, so the count never jumps", () => {
    expect(setupSteps({ ...base, guardian: null })).toBeNull();
    expect(setupSteps({ ...base, schoolLoading: true })).toBeNull();
  });
});
