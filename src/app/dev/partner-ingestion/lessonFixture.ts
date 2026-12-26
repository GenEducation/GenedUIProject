/** SYNTHETIC lessons for the dev harness and the tests, answering the lesson endpoints as the backend does (ADR 0055). */
import type { AddedQuestion } from "@/features/partner/types/sources";
import { asLessonQuestion } from "@/features/partner/utils/lessonReview";
import type { LessonEdit, LessonMaterial, LessonQuestion, LessonStatus, LessonView, RevisionStatus } from "@/features/partner/types/lesson";

const profiles = (device = true) => [
  { profile: "web" as const, available: true },
  { profile: "device" as const, available: device },
];
const teach = (id: string, title: string, ...text: string[]): LessonMaterial => ({ resource_id: id, kind: "teaching", content: { title, text }, profiles: profiles() });
const ask = (id: string, content: LessonQuestion, device = true): LessonMaterial => ({ resource_id: id, kind: "question", content, profiles: profiles(device) });
const mcq = (prompt: string, right: number, ...texts: string[]): LessonQuestion => ({
  prompt,
  options: texts.map((text, i) => ({ id: `o${i}`, text })),
  rule: { kind: "mcq", mode: "single", correct_option_id: `o${right}` },
});

const sections = (): LessonView["sections"] => [
  {
    section_id: "sec-1",
    title: "Day and night",
    nodes: [
      {
        node_id: "step-1",
        title: "What causes day and night?",
        materials: [
          teach("step-1", "What causes day and night?", "The Sun seems to rise in the east and set in the west. It is the Earth that turns.", "The side of the Earth facing the Sun has day. The other side has night."),
          ask("q-1", mcq("What makes day turn into night?", 1, "The Sun switches off", "The Earth turns", "The Moon covers the Sun", "Clouds block the light")),
          ask("q-2", { prompt: "Match each part of the model to what it stands for.", rule: { kind: "matching", pairs: [{ left: "Torch", right: "Sun" }, { left: "Globe", right: "Earth" }] } }, false),
          { resource_id: "pic-1", kind: "visual", content: {}, profiles: profiles() },
        ],
      },
      {
        node_id: "step-2",
        title: "Day and night with a globe",
        materials: [
          teach("step-2", "Day and night with a globe", "Place a globe on a table and shine a torch on one side of it."),
          ask("q-3", { prompt: "Put these in order, starting at sunrise.", rule: { kind: "sequence", expected_order: ["Morning", "Noon", "Evening", "Night"] } }),
          { resource_id: "act-1", kind: "activity", profiles: profiles(), content: { prompt: "Tell a friend why India and Brazil don't have noon at the same time.", rule: { kind: "activity", mode: "speak", example_answer: "They are on different sides of the Earth, so they face the Sun at different times." } } },
        ],
      },
    ],
  },
  {
    section_id: "sec-2",
    title: "Seasons",
    nodes: [
      {
        node_id: "step-3",
        title: "Seasons",
        materials: [
          teach("step-3", "Seasons", "Seasons follow the same order every year."),
          ask("q-4", { prompt: "How many seasons does the Indian calendar name?", rule: { kind: "numeric", expected: "6", unit: "none" } }),
          ask("q-5", { prompt: "The [1] comes after summer.", options: ["monsoon", "night", "sunrise"].map((text, i) => ({ id: `o${i}`, text })), rule: { kind: "blanks", blanks: [{ accepted: ["monsoon"] }] } }),
        ],
      },
    ],
  },
];

/** One chapter's lesson: corrections make a new draft, which is ready again `checkMs` after the last one. */
export function lessonServer(sourceId: string, start: "ready" | "live", checkMs: number) {
  let n = 1;
  let live: string | null = start === "live" ? "rev-1" : null;
  let draft: string | null = start === "ready" ? "rev-1" : null;
  let content = sections();
  let checkingUntil = 0;
  const edits: LessonEdit[] = [];
  /** What Zoovi was asked for, one per suggestion. */
  const asked: { idea?: string; declined: string[] }[] = [];
  /** The lesson before each correction, for undo. */
  const before: LessonView["sections"][] = [];
  const digestOf = (rev: string) => rev.replace(/\D/g, "").padStart(64, "0");
  const checking = () => Date.now() < checkingUntil;

  const view = (rev: string): LessonView => ({
    source_id: sourceId,
    revision_id: rev,
    digest: digestOf(rev),
    sections: checking() && rev === draft ? [] : content,
    coverage: [
      { official_id: "SYNTHETIC-1", wording: "Explains why day and night happen", node_refs: ["step-1", "step-2"], taught: true, checked: true },
      { official_id: "SYNTHETIC-2", wording: "Describes how seasons repeat each year", node_refs: ["step-3"], taught: true, checked: true },
    ],
    readiness: { ready: !checking(), reasons: checking() ? ["rechecking_changes"] : [] },
  });

  const apply = (edit: LessonEdit) => {
    content = content.map((s) => ({
      ...s,
      nodes: s.nodes.map((node) => {
        let materials = node.materials.filter((m) => m.kind === "teaching" || edit.operation !== "remove" || m.resource_id !== edit.resource_id);
        if (edit.operation === "regenerate")
          materials = materials.map((m) => m.resource_id === edit.resource_id && m.kind === "question" ? ask(`${m.resource_id}-new-${n}`, mcq("Why does your town have night?", 0, "It faces away from the Sun", "The Sun goes out", "It is winter")) : m);
        if (edit.operation === "add" && edit.resource_id === node.node_id)
          materials = [...materials, ask(`added-${n}`, asLessonQuestion(edit.value!.question))];
        return { ...node, materials };
      }),
    }));
  };

  return {
    edits,
    asked,
    status: (): LessonStatus =>
      draft && !checking() ? "ready_for_review" : live ? (draft ? "published_changes_preparing" : "published") : "preparing",
    /** `[http status, body]` for a lesson path of this chapter, or null when the path is not one. */
    answer(path: string, method: string, headers: Headers, body: unknown): [number, unknown] | null {
      if (path.endsWith("/revision")) {
        const ready = draft !== null && !checking();
        const status: RevisionStatus = {
          source_id: sourceId, live_revision_id: live, draft_revision_id: draft,
          stage: ready ? "ready" : draft ? "rechecking" : "published", actions: ready ? ["review", "publish"] : [],
        }; // prettier-ignore
        return [200, status];
      }
      if (path.endsWith("/draft") && method === "PATCH") {
        if (headers.get("If-Match") !== digestOf(draft ?? live!)) return [409, { message: "This chapter changed. Reload to see the latest." }];
        const edit = body as LessonEdit;
        if (edit.operation === "undo") {
          const earlier = before.pop();
          if (!earlier) return [422, { message: "nothing_to_undo" }];
          edits.pop();
          content = earlier;
        } else {
          before.push(content);
          apply(edit);
          edits.push(edit);
        }
        n += 1;
        draft = `rev-${n}`;
        // An accepted question goes straight in; every other change is prepared and checked again.
        checkingUntil = before.length > 0 && edit.operation !== "add" ? Date.now() + checkMs : 0;
        return [202, { revision_id: draft, affected_resources: [edit.resource_id] }];
      }
      if (path.endsWith("/draft/questions/suggest") && method === "POST") {
        const ask = body as { idea?: string; declined: string[] };
        asked.push(ask);
        const question: AddedQuestion = {
          id: `s-${asked.length}`, section_key: "step", concept_key: "step", origin: "ai_assisted", answer_kind: "mcq",
          prompt: `${ask.idea ?? "Which of these repeats every year?"}${ask.declined.length ? ` (${ask.declined.length + 1})` : ""}`,
          options: ["The seasons", "A power cut", "A new shop opening"], correct_option_index: 0,
        }; // prettier-ignore
        return [200, { question, device_note: null }];
      }
      if (path.endsWith("/draft/questions/check") && method === "POST") {
        const { question } = body as { question: AddedQuestion };
        const long = question.options?.findIndex((o) => o.length > 60) ?? -1;
        return [200, { question, device_note: long < 0 ? null : `Option ${long + 1} is too long for the device.` }];
      }
      if (path.endsWith("/revisions/publish") && method === "POST") {
        const { revision_id, artifact_hash } = body as { revision_id: string; artifact_hash: string };
        if (!headers.get("Idempotency-Key")) return [422, { message: "Idempotency-Key is required" }];
        if (revision_id !== draft || artifact_hash !== digestOf(draft) || checking())
          return [409, { message: "This chapter changed since you reviewed it. Review it again." }];
        live = draft;
        draft = null;
        return [200, { revision_id, artifact_hash, published_version: "SYNTHETIC" }];
      }
      const rev = /\/revisions\/(rev-\d+)$/.exec(path)?.[1];
      return rev ? [200, view(rev)] : null;
    },
  };
}
