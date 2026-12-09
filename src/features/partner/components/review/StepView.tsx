"use client";

/**
 * One lesson step, in three lanes that never mix: To do (what still needs the partner, one card at a time), Accepted and
 * Rejected. Background (the step's goals, its device fit, why Zoovi left slots open) is a tap away, never in the way.
 */
import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import {
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  Info,
  Loader2,
  PenLine,
  Sparkles,
  Target,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { DeviceReadiness } from "../DeviceFit";
import { KIND_LABEL, keyText } from "../QuestionFormats";
import { PictureQuestionsPanel } from "../PictureQuestionsPanel";
import { blankFor, type WriteTarget } from "../StepGuide";
import { Deck } from "./Deck";
import { DeviceFixPanel } from "./DeviceFixPanel";
import { fitOf, isNeeded, orderForDevice } from "./deviceFix";
import { SettledRow, TextbookTag, TextbookTodo, ZooviCard, chip } from "./cards";
import { QuestionForm, RemovedCard, draftOf, fromPrinted } from "./forms";
import { GROUP_LABEL, type ReviewStep, type StepGroup, type TodoItem } from "./model";
import type { ReviewModel } from "./useReviewModel";
import type { AddedQuestion, BankQuestion, DeviceLimits, StepAction } from "../../types/sources";

type Lane = "todo" | "textbook" | "accepted" | "rejected";

export const GROUP_PILL: Record<StepGroup, string> = {
  needs: "bg-amber-300 text-[#1D6315]",
  writing: "bg-violet-100 text-violet-800",
  gened: "bg-[#1D6315]/8 text-[#1D6315]/65",
  done: "bg-emerald-600 text-white",
};

export function StepView({
  step,
  total,
  model,
  sourceId,
  next,
  justDone,
  onNext,
}: {
  step: ReviewStep;
  total: number;
  model: ReviewModel;
  sourceId: string;
  /** The next step that needs the partner, for the step-complete card. */
  next: ReviewStep | null;
  /** This step was finished a moment ago: say so before moving on. */
  justDone: boolean;
  onNext: () => void;
}) {
  // What the device can show first, then what needs a fix for it.
  const zoovi = orderForDevice(step.todo.filter((t): t is Extract<TodoItem, { kind: "zoovi" }> => t.kind === "zoovi"));
  // What the step still lacks, kept in view while Zoovi writes for it so the partner sees the ask landed.
  const showMissing =
    zoovi.length === 0 && (step.group === "needs" || step.group === "writing") && step.missing.length > 0;
  // What needs acting on: questions to decide and what is missing. Optional textbook items are counted where they're listed.
  const todoCount =
    step.todo.length + (step.group === "needs" && step.todo.length === 0 ? step.missing.length : 0);
  // Open where the work is: Zoovi's questions and what is missing first, then the textbook questions, then what's settled.
  const [lane, setLane] = useState<Lane>(
    todoCount || (step.node && step.group !== "done")
      ? "todo"
      : step.optionalLeft || (!step.node && step.optional.length)
        ? "textbook"
        : "accepted",
  );
  // A step that isn't ready on the device opens on its details, where the device check says which concept is short.
  const [panel, setPanel] = useState<"goals" | "details" | null>(
    step.deviceShort > 0 && hasDetails(step) ? "details" : null,
  );
  /** A question being written or rewritten in this step, and what saving it does. */
  const [form, setForm] = useState<
    | { kind: "write"; target: WriteTarget }
    | { kind: "textbook"; question: AddedQuestion }
    | { kind: "edit"; q: BankQuestion }
    | null
  >(null);

  // A step opened from the rail takes focus, so keyboard and screen-reader users land on what just appeared.
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (document.activeElement?.closest("nav[aria-label='Lesson steps']"))
      heading.current?.focus({ preventScroll: true });
  }, []);
  const goalsDone = step.goals.filter((g) => g.covered).length;
  const lanes: { key: Lane; label: string; count: number; hint?: string }[] = [
    // A chapter without Zoovi's questions has nothing to decide: its work is all in the textbook tab.
    ...(step.node ? [{ key: "todo" as const, label: "To do", count: todoCount }] : []),
    ...(step.optional.length
      ? [
          {
            key: "textbook" as const,
            label: "Textbook",
            count: step.optionalLeft,
            hint: "Printed questions only you can answer or rewrite. Optional: they never hold the step up.",
          },
        ]
      : []),
    { key: "accepted", label: "Accepted", count: step.accepted.length },
    ...(step.rejected.length ? [{ key: "rejected" as const, label: "Rejected", count: step.rejected.length }] : []),
  ];

  const formView = form && (
    <div className="flex flex-col gap-2">
      {form.kind === "write" && (
        <p className="text-[12.5px] font-bold text-[#1D6315]/60">
          For &ldquo;{form.target.statement}&rdquo; · counts as soon as you add it
        </p>
      )}
      <QuestionForm
        lockPlace={form.kind !== "textbook"}
        initial={
          form.kind === "write" ? blankFor(form.target) : form.kind === "edit" ? form.q.question.body : form.question
        }
        sections={model.sections}
        concepts={model.concepts}
        submitLabel={form.kind === "edit" ? "Save changes" : undefined}
        onCancel={() => setForm(null)}
        onDone={(body) => {
          setForm(null);
          if (form.kind === "write") void model.write(form.target, body);
          else if (form.kind === "edit") void model.edit(form.q, body);
          else model.putAdded(body);
        }}
      />
    </div>
  );

  return (
    <section aria-label={step.title} className="flex flex-col gap-5">
      {/* One compact band that stays at the top while the step scrolls under it, so the question gets the height. */}
      {/* Pinned to the scroll area's very top edge (its padding is 24px, 32px from md), covering what scrolls under it. On a
      phone it scrolls away with the step instead: pinned, it would take a third of the screen from the question. */}
      <header className="relative z-20 -mt-6 flex flex-col gap-3 bg-[#F7F4EA] pt-6 md:sticky md:-top-8 md:-mt-8 md:pt-8">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <span className="text-[11.5px] font-black tabular-nums text-[#1D6315]/40" aria-label={`Step ${step.index + 1} of ${total}`}>
            {step.index + 1}/{total}
          </span>
          <h2
            ref={heading}
            tabIndex={-1}
            className="min-w-0 truncate text-[21px] font-black leading-tight tracking-tight text-[#1D6315] outline-none"
            title={step.title}
          >
            {step.name}
          </h2>
          <span className={`${chip} ${GROUP_PILL[step.group]}`}>{GROUP_LABEL[step.group]}</span>
          <span className="flex-1" />
          {step.goals.length > 0 && (
            <HeaderToggle
              on={panel === "goals"}
              onClick={() => setPanel((p) => (p === "goals" ? null : "goals"))}
              icon={<Target size={13} />}
            >
              <span className="flex gap-0.5" aria-hidden>
                {step.goals.map((g) => (
                  <span
                    key={g.key}
                    className={`h-1.5 w-3 rounded-full ${g.covered ? "bg-[#287624]" : "bg-[#1D6315]/15"}`}
                  />
                ))}
              </span>
              Goals {goalsDone}/{step.goals.length}
            </HeaderToggle>
          )}
          {hasDetails(step) && (
            <HeaderToggle
              on={panel === "details"}
              onClick={() => setPanel((p) => (p === "details" ? null : "details"))}
              icon={<Info size={13} />}
            >
              Details
            </HeaderToggle>
          )}
        </div>

        <div role="tablist" aria-label="This step's questions" className="flex gap-1 overflow-x-auto border-b border-[#1D6315]/8">
          {lanes.map((l) => {
            const on = lane === l.key;
            const urgent = l.key === "todo" && l.count > 0;
            return (
              // eslint-disable-next-line no-restricted-syntax -- a tab with an underline, not an action button.
              <button
                key={l.key}
                type="button"
                role="tab"
                aria-selected={on}
                title={l.hint}
                onClick={() => setLane(l.key)}
                className={`relative -mb-px flex shrink-0 items-center gap-2 px-3 pb-2.5 pt-1 text-[13.5px] font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#287624] ${
                  on ? "text-[#1D6315]" : "text-[#1D6315]/45 hover:text-[#1D6315]/75"
                }`}
              >
                {l.key === "textbook" && <BookOpen size={14} aria-hidden />}
                {l.label}
                <span
                  className={`min-w-5 rounded-full px-1.5 text-center text-[11px] font-black tabular-nums ${
                    urgent
                      ? "bg-amber-300 text-[#1D6315]"
                      : on
                        ? "bg-[#1D6315] text-white"
                        : "bg-[#1D6315]/6 text-[#1D6315]/50"
                  }`}
                >
                  {l.count}
                </span>
                {on && <span aria-hidden className="absolute inset-x-1 bottom-0 h-[3px] rounded-full bg-[#287624]" />}
              </button>
            );
          })}
        </div>
      </header>

      {panel === "goals" && (
        <ul aria-label="Goals" className="flex flex-col gap-1.5 rounded-2xl bg-white/70 px-4 py-3">
          {step.goals.map((g) => (
            <li key={g.key} className="flex items-start gap-2 text-[13px] text-[#1D6315]/80">
              {g.covered ? (
                <CheckCircle2 size={15} className="mt-0.5 shrink-0 text-emerald-600" aria-hidden />
              ) : (
                <span aria-hidden className="mt-1 h-3 w-3 shrink-0 rounded-full border-2 border-[#1D6315]/20" />
              )}
              <span>
                {g.statement}
                <span className="text-[#1D6315]/40"> · {g.concept}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
      {panel === "details" && step.node && <StepDetails step={step} limits={model.pkg?.device_limits} />}

      {lane === "todo" && (
        <div role="tabpanel" aria-label="To do" className="flex flex-col gap-4">
          {formView}
          {justDone && (
            <motion.div
              role="status"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex items-center gap-2.5 rounded-2xl bg-emerald-600 px-4 py-3 text-sm font-bold text-white"
            >
              <CheckCircle2 size={18} aria-hidden />
              Step {step.index + 1} done.
              {next ? ` Opening step ${next.index + 1}…` : " Nothing else needs you right now."}
            </motion.div>
          )}

          {zoovi.length > 0 && (
            <Deck
              key={step.key}
              stepKey={step.key}
              items={zoovi}
              busy={model.busy}
              sections={model.sections}
              concepts={model.concepts}
              onAccept={(q) => void model.accept(q)}
              onReject={(q, r, n) => void model.reject(q, r, n)}
              onEdit={(q, b) => void model.edit(q, b)}
              onAcceptMany={(qs) => void model.acceptMany(step.key, qs)}
              recommended={(model.reviewPart(step.key)?.recommended_to_accept ?? []).filter((r) =>
                zoovi.some((t) => t.q.question_id === r.question_id),
              ).length}
              onAcceptRecommended={() => void model.acceptRecommended(step.key)}
              deviceFix={(q) => (
                <DeviceFixPanel
                  key={`${q.question_id}:${q.version}`}
                  q={q}
                  model={model}
                  needed={isNeeded(q, step.node)}
                  offerKeep={false}
                />
              )}
              extra={
                step.node && !step.writing ? (
                  <AskMore busy={model.busy === `more:${step.key}`} onAsk={(h) => void model.ask(step.key, h)} />
                ) : null
              }
            />
          )}

          {/* With goals still missing, they say Zoovi is writing for them; otherwise one card says it. */}
          {step.writing && !showMissing && <WritingCard queued={model.queued} />}

          {showMissing && (
            <Missing
              step={step}
              busy={model.busy}
              writing={step.writing}
              queued={model.queued}
              onKeep={(k) => void model.keep(k)}
              onAcceptCorrection={(k) => void model.acceptCorrection(k)}
              onWrite={(target) => setForm({ kind: "write", target })}
              askedFor={model.askedFor(step.key)}
              onAsk={(hints, goal) => void model.ask(step.key, hints, goal)}
            />
          )}

          {step.group === "gened" && (
            <Quiet icon={<Info size={16} />}>
              Nothing for you to do here. Zoovi has no plan for what this step should check yet; GenEd is the one to fix
              that.
            </Quiet>
          )}

          {step.group === "done" && zoovi.length === 0 && !justDone && (
            <StepComplete
              step={step}
              next={next}
              onNext={onNext}
              onTextbook={step.optionalLeft ? () => setLane("textbook") : undefined}
            />
          )}

        </div>
      )}

      {lane === "textbook" && (
        <div role="tabpanel" aria-label="Textbook" className="flex flex-col gap-3">
          {formView}
          <p className="text-[12.5px] text-[#1D6315]/55">
            Printed questions Zoovi couldn&rsquo;t finish on its own. Give an answer, rewrite one, or pick its picture. All
            optional; they save as you type.
          </p>
          {step.optional.map((item) =>
            item.kind === "zoovi" ? null : (
              <TextbookTodo
                key={`${item.kind}-${item.id}`}
                item={item}
                sourceId={sourceId}
                draft={item.kind === "printed_answer" ? model.answers[item.q.item_key] : undefined}
                concepts={model.concepts}
                removedKeys={model.removedKeys}
                pictureChoices={model.pictureChoices}
                onAnswer={(d) => model.setAnswer(item.id, d)}
                onRewrite={() =>
                  item.kind === "printed_retype" && setForm({ kind: "textbook", question: fromPrinted(item.q, model.concepts) })
                }
                onRemovePictures={model.removePictures}
                onChoosePicture={model.choosePicture}
              />
            ),
          )}
        </div>
      )}

      {lane === "accepted" && (
        <div role="tabpanel" aria-label="Accepted" className="flex flex-col gap-3">
          {formView}
          {step.accepted.length === 0 ? (
            <Quiet>Nothing accepted in this step yet.</Quiet>
          ) : (
            <ul className="flex flex-col gap-2">
              {step.accepted.map((item) => (
                <SettledRow
                  key={`${item.kind}-${item.id}`}
                  item={item}
                  tone="accepted"
                  appOnly={
                    item.kind === "zoovi" && fitOf(item.q) === "app_only" && !model.keptAppOnly.has(item.q.question_id)
                      ? isNeeded(item.q, step.node)
                        ? "needed"
                        : "optional"
                      : null
                  }
                  actions={
                    item.kind === "zoovi" ? (
                      <Button
                        size="sm"
                        variant="outline"
                        leadingIcon={<PenLine size={14} />}
                        title="Editing sends it back to To do for a fresh decision"
                        onClick={() => setForm({ kind: "edit", q: item.q })}
                      >
                        Edit
                      </Button>
                    ) : item.kind === "own" ? (
                      <>
                        <Button
                          size="sm"
                          variant="outline"
                          leadingIcon={<PenLine size={14} />}
                          onClick={() => setForm({ kind: "textbook", question: item.q })}
                        >
                          Edit
                        </Button>
                        <Button
                          size="sm"
                          variant="tertiary"
                          leadingIcon={<Trash2 size={14} />}
                          onClick={() => model.removeAdded(item.q.id)}
                        >
                          Remove
                        </Button>
                      </>
                    ) : item.kind === "printed_kept" && !item.edited ? (
                      <Button
                        size="sm"
                        variant="outline"
                        leadingIcon={<PenLine size={14} />}
                        onClick={() =>
                          setForm({ kind: "textbook", question: fromPrinted(item.q, model.concepts) })
                        }
                      >
                        Edit
                      </Button>
                    ) : undefined
                  }
                >
                  {item.kind === "zoovi" && <ZooviCard q={item.q} hidePrompt />}
                  {item.kind === "zoovi" && fitOf(item.q) === "app_only" && !model.keptAppOnly.has(item.q.question_id) && (
                    <DeviceFixPanel q={item.q} model={model} needed={isNeeded(item.q, step.node)} />
                  )}
                  {item.kind === "own" && (
                    <div className="flex flex-col gap-1 text-[13px] text-[#1D6315]/75">
                      <p>
                        {KIND_LABEL[item.q.answer_kind]} · Answer{" "}
                        <span className="font-bold text-[#1D6315]">{keyText(item.q)}</span>
                      </p>
                    </div>
                  )}
                  {item.kind === "printed_answer" && (
                    <RemovedCard
                      question={item.q}
                      concepts={model.concepts.filter((c) => c.section_key === item.q.section_key)}
                      draft={model.answers[item.q.item_key] ?? draftOf(item.q, undefined)}
                      onChange={(d) => model.setAnswer(item.q.item_key, d)}
                    />
                  )}
                  {item.kind === "printed_kept" && (
                    <div className="flex flex-col gap-2">
                      <TextbookTag />
                      {item.q.options.length > 0 ? (
                        <ul className="flex flex-wrap gap-1.5">
                          {item.q.options.map((o, i) => (
                            <li key={i} className="rounded-lg bg-[#F7F4EA] px-2.5 py-1 text-[12.5px] text-[#1D6315]/80">
                              {o}
                            </li>
                          ))}
                        </ul>
                      ) : item.q.expected_numeric ? (
                        <p className="text-[13px] text-[#1D6315]/75">
                          Answer · <span className="font-bold text-[#1D6315]">{item.q.expected_numeric}</span>
                        </p>
                      ) : null}
                      {item.edited && <p className="text-[12px] text-[#1D6315]/55">You rewrote it; your version is under Accepted.</p>}
                    </div>
                  )}
                  {item.kind === "picture" && (
                    <PictureQuestionsPanel
                      sourceId={sourceId}
                      pictures={[item.q]}
                      removed={model.removedKeys}
                      chosen={model.pictureChoices}
                      onRemove={model.removePictures}
                      onChoose={model.choosePicture}
                    />
                  )}
                </SettledRow>
              ))}
            </ul>
          )}
        </div>
      )}

      {lane === "rejected" && (
        <div role="tabpanel" aria-label="Rejected" className="flex flex-col gap-3">
          <ul className="flex flex-col gap-2">
            {step.rejected.map((item) => (
              <SettledRow key={`${item.kind}-${item.id}`} item={item} tone="rejected">
                {item.kind === "zoovi" ? (
                  <ZooviCard q={item.q} hidePrompt />
                ) : (
                  <PictureQuestionsPanel
                    sourceId={sourceId}
                    pictures={[item.q]}
                    removed={model.removedKeys}
                    chosen={model.pictureChoices}
                    onRemove={model.removePictures}
                    onChoose={model.choosePicture}
                  />
                )}
              </SettledRow>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

function HeaderToggle({
  on,
  onClick,
  icon,
  children,
}: {
  on: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    // eslint-disable-next-line no-restricted-syntax -- a compact disclosure chip in the step header.
    <button
      type="button"
      aria-expanded={on}
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[12px] font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#287624] ${
        on
          ? "border-[#1D6315]/25 bg-white text-[#1D6315]"
          : "border-[#1D6315]/10 bg-white/50 text-[#1D6315]/60 hover:text-[#1D6315]"
      }`}
    >
      {icon}
      {children}
    </button>
  );
}

function Quiet({ icon, children }: { icon?: React.ReactNode; children: React.ReactNode }) {
  return (
    <p className="flex items-start gap-2.5 rounded-2xl border border-dashed border-[#1D6315]/12 px-4 py-3.5 text-[13px] text-[#1D6315]/60">
      {icon && <span className="mt-px shrink-0 text-[#287624]">{icon}</span>}
      <span>{children}</span>
    </p>
  );
}

function WritingCard({ queued }: { queued: boolean }) {
  return (
    <div
      role="status"
      className="flex items-center gap-3 rounded-[22px] border border-dashed border-violet-300 bg-violet-50/60 px-5 py-4 text-violet-900"
    >
      <Loader2 size={18} className="shrink-0 animate-spin" aria-hidden />
      <span className="text-[13.5px] font-bold">
        {queued ? "Zoovi will start writing questions for this step shortly" : "Zoovi is writing questions for this step"}
        <span className="block text-[12px] font-normal text-violet-900/70">They&rsquo;ll appear here, marked New.</span>
      </span>
    </div>
  );
}

/** One line per missing thing, each with the button that fixes it. */
function missingLine(a: StepAction): { text: string; sub?: string } {
  switch (a.kind) {
    case "keep_concept":
      return { text: `“${a.concept}” is on hold`, sub: a.detail };
    case "accept_correction":
      return { text: `Zoovi suggests a corrected description for “${a.concept}”`, sub: a.proposed_definition ?? undefined };
    case "prepare_more":
      return {
        text: "Zoovi has prepared more questions twice and this step is still short",
        sub: "Prepare more, or write your own",
      };
    case "add_activity":
      return { text: `“${a.concept}” needs an activity`, sub: "Learners write, speak, read aloud or listen" };
    case "add_question":
      return a.obligation_key
        ? {
            text: a.detail ?? `“${a.concept}” needs questions`,
            sub: a.needed ? `Needs ${a.needed} more ${a.needed === 1 ? "question" : "questions"}` : "Needs more questions",
          }
        : { text: `“${a.concept}” has no questions yet` };
    case "more_questions":
      return {
        text: `Needs ${a.count ?? 1} more different ${a.count === 1 ? "question" : "questions"}`,
        sub: "Two versions of one question count once",
      };
    default:
      return { text: "Needs questions" };
  }
}

/** Quick hints, one tap each: what partners most often want different, so a hint rarely needs typing. */
const HINTS = ["Use everyday examples", "Make them word problems", "Make them easier", "Make them harder"];

/** A goal Zoovi can write for: a question or an activity it still needs. */
const askable = (a: StepAction) => a.kind === "add_question" || a.kind === "add_activity" || a.kind === "more_questions";
/** Names one goal of a step, to remember which one Zoovi was asked to write for. */
const goalKey = (a: StepAction, i: number) => `${a.concept_key ?? ""}/${a.obligation_key ?? a.kind}/${i}`;

/**
 * What the step still needs, each with the way to get it. Asking Zoovi is one click, for the whole step or for one goal; a
 * hint is optional and mostly one tap. While Zoovi writes, the goals say so, so the partner knows the ask landed.
 */
function Missing({
  step,
  busy,
  writing,
  queued,
  askedFor,
  onKeep,
  onAcceptCorrection,
  onWrite,
  onAsk,
}: {
  step: ReviewStep;
  busy: string | null;
  writing: boolean;
  queued: boolean;
  /** The goal Zoovi was asked to write for; null when it writes for the whole step. */
  askedFor: string | null;
  onKeep: (conceptKey: string) => void;
  onAcceptCorrection: (conceptKey: string) => void;
  onWrite: (target: WriteTarget) => void;
  onAsk: (hints: string[], goal?: string | null) => void;
}) {
  // Once the automatic refills are spent, "Prepare more" on its own line asks instead.
  const spent = step.missing.some((a) => a.kind === "prepare_more");
  const goals = step.missing.filter(askable);
  const canAsk = !spent && goals.length > 0;
  const asking = busy === `more:${step.key}`;
  const total = goals.reduce((n, a) => n + (a.kind === "add_question" ? (a.needed ?? 0) : a.kind === "more_questions" ? (a.count ?? 1) : 1), 0);
  const [hinting, setHinting] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const [hint, setHint] = useState("");
  const hints = [...picked, ...(hint.trim() ? [hint.trim()] : [])];
  const ask = (extra: string[] = [], goal: string | null = null) => {
    onAsk([...hints, ...extra], goal);
    setHinting(false);
    setPicked([]);
    setHint("");
  };

  return (
    <section aria-label="Still missing" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <h3 className="whitespace-nowrap text-[13px] font-black uppercase tracking-[0.12em] text-amber-800">
          Still missing
        </h3>
        <span className="flex-1" />
        {writing ? (
          <span role="status" className="flex items-center gap-2 text-[12.5px] font-bold text-violet-800">
            <Loader2 size={14} className="animate-spin" aria-hidden />
            {queued ? "Zoovi will start writing shortly" : "Zoovi is writing"}
            {askedFor ? " for the goal you picked" : ""} · new questions appear here, marked New
          </span>
        ) : (
          canAsk &&
          !hinting && (
            // On a phone: the ask fills its own row under the heading, with the hint beside it.
            <div className="flex w-full items-center gap-2 sm:w-auto">
              <Button
                size="sm"
                className="flex-1 sm:order-last sm:flex-none"
                leadingIcon={<Sparkles size={14} />}
                loading={asking}
                onClick={() => ask()}
              >
                {total > 1 ? `Ask Zoovi for all ${total}` : "Ask Zoovi to write it"}
              </Button>
              <Button size="sm" variant="tertiary" onClick={() => setHinting(true)}>
                Add a hint
              </Button>
            </div>
          )
        )}
      </div>

      {hinting && !writing && (
        <div className="flex flex-col gap-2.5 rounded-2xl border border-violet-200 bg-violet-50/50 p-3.5">
          <p id={`hint-${step.key}`} className="text-[12px] font-bold text-violet-900">
            Anything Zoovi should do differently? Tap one, or write your own.
          </p>
          <div role="group" aria-labelledby={`hint-${step.key}`} className="flex flex-wrap gap-1.5">
            {HINTS.map((h) => {
              const on = picked.includes(h);
              return (
                // eslint-disable-next-line no-restricted-syntax -- a toggle chip, one of a group of hints.
                <button
                  key={h}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setPicked((p) => (on ? p.filter((x) => x !== h) : [...p, h]))}
                  className={`rounded-full border px-3 py-1.5 text-[12px] font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#287624] ${
                    on
                      ? "border-violet-700 bg-violet-700 text-white"
                      : "border-violet-200 bg-white text-violet-900/80 hover:border-violet-400"
                  }`}
                >
                  {on && <Check size={12} strokeWidth={3} className="mr-1 inline" aria-hidden />}
                  {h}
                </button>
              );
            })}
          </div>
          <form
            className="flex flex-wrap items-center gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              ask();
            }}
          >
            <input
              autoFocus
              aria-label="Your own hint for Zoovi (optional)"
              className="min-w-[200px] flex-1 rounded-xl border border-violet-200 bg-white px-3 py-2 text-[13px] text-[#1D6315] placeholder:text-[#1D6315]/35 focus:outline-none focus:border-[#287624] focus:ring-2 focus:ring-[#287624]/15"
              maxLength={300}
              placeholder="Or in your own words"
              value={hint}
              onChange={(e) => setHint(e.target.value)}
            />
            <Button size="sm" type="submit" leadingIcon={<Sparkles size={14} />} loading={asking}>
              {hints.length ? "Ask with this hint" : "Ask Zoovi"}
            </Button>
            <Button size="sm" variant="tertiary" onClick={() => setHinting(false)}>
              Cancel
            </Button>
          </form>
        </div>
      )}

      <ul className="flex flex-col gap-2">
        {step.missing.map((a, i) => {
          const { text, sub } = missingLine(a);
          const forGoal = askable(a);
          const key = goalKey(a, i);
          // Only the goal asked for says Zoovi is writing; the others keep what they need.
          const here = writing && forGoal && (!askedFor || askedFor === key);
          return (
            <li
              key={i}
              className={`flex flex-wrap items-center gap-3 rounded-2xl border bg-white px-4 py-3 ${
                here ? "border-violet-200" : "border-amber-200"
              }`}
            >
              {here ? (
                <Loader2 size={14} className="shrink-0 animate-spin text-violet-600" aria-hidden />
              ) : (
                <span aria-hidden className="h-2 w-2 shrink-0 rounded-full bg-amber-400" />
              )}
              <span className="min-w-[200px] flex-1">
                <span className="block text-[13.5px] font-bold text-[#1D6315]">{text}</span>
                <span className={`block text-[12px] ${here ? "text-violet-800" : "text-[#1D6315]/55"}`}>
                  {here ? "Zoovi is writing for this" : sub}
                </span>
              </span>
              {a.kind === "keep_concept" && a.concept_key && (
                <Button size="sm" variant="outline" loading={busy === `keep:${a.concept_key}`} onClick={() => onKeep(a.concept_key!)}>
                  Keep it
                </Button>
              )}
              {a.kind === "accept_correction" && a.concept_key && (
                <Button
                  size="sm"
                  variant="outline"
                  leadingIcon={<CheckCircle2 size={14} />}
                  loading={busy === `correct:${a.concept_key}`}
                  onClick={() => onAcceptCorrection(a.concept_key!)}
                >
                  Accept the correction
                </Button>
              )}
              {a.kind === "prepare_more" && (
                <Button
                  size="sm"
                  variant="secondary"
                  leadingIcon={<Sparkles size={14} />}
                  loading={asking}
                  disabled={writing}
                  onClick={() => ask()}
                >
                  Prepare more
                </Button>
              )}
              {canAsk && !here && forGoal && goals.length > 1 && (
                <Button
                  size="sm"
                  variant="secondary"
                  leadingIcon={<Sparkles size={14} />}
                  disabled={asking || writing}
                  title={
                    writing
                      ? "Zoovi is writing for another goal in this step. Ask for this one once it's done."
                      : "Zoovi writes questions for this goal only"
                  }
                  onClick={() =>
                    ask([`Write questions only for this goal: ${a.detail ?? a.concept ?? text}`], key)
                  }
                >
                  Ask Zoovi
                </Button>
              )}
              {(a.kind === "add_activity" || a.kind === "add_question") && a.concept_key && (
                <Button
                  size="sm"
                  variant="outline"
                  leadingIcon={<PenLine size={14} />}
                  onClick={() =>
                    onWrite({
                      sectionKey: step.key,
                      conceptKey: a.concept_key!,
                      obligationKey: a.obligation_key,
                      statement: a.detail ?? a.concept ?? "",
                      activity: a.kind === "add_activity",
                    })
                  }
                >
                  Write one
                </Button>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** More from Zoovi, in the deck's toolbar: one click asks for more questions for this step. */
function AskMore({ busy, onAsk }: { busy: boolean; onAsk: (hints: string[]) => void }) {
  return (
    <Button
      size="sm"
      variant="tertiary"
      leadingIcon={<Sparkles size={14} />}
      loading={busy}
      className="self-start"
      title="Zoovi writes more questions for this step; they arrive marked New"
      onClick={() => onAsk([])}
    >
      More from Zoovi
    </Button>
  );
}

function StepComplete({
  step,
  next,
  onNext,
  onTextbook,
}: {
  step: ReviewStep;
  next: ReviewStep | null;
  onNext: () => void;
  onTextbook?: () => void;
}) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-[22px] bg-white px-6 py-9 text-center">
      <span className="grid h-12 w-12 place-items-center rounded-full bg-emerald-600 text-white">
        <CheckCircle2 size={26} aria-hidden />
      </span>
      <p className="text-lg font-black text-[#1D6315]">Step {step.index + 1} is done</p>
      <p className="text-[13px] text-[#1D6315]/55">
        {step.accepted.length} accepted{step.optionalLeft ? ` · ${step.optionalLeft} optional left` : ""}
      </p>
      <div className="flex flex-wrap justify-center gap-2">
        {next && (
          <Button trailingIcon={<ArrowRight size={16} />} onClick={onNext}>
            Next: {next.name}
          </Button>
        )}
        {onTextbook && (
          <Button variant="outline" leadingIcon={<BookOpen size={15} />} onClick={onTextbook}>
            Answer textbook questions
          </Button>
        )}
      </div>
    </div>
  );
}

/** Whether the step has any background worth a Details toggle. */
function hasDetails(step: ReviewStep): boolean {
  const node = step.node;
  return (
    !!node &&
    node.concepts.some(
      (c) => !!c.pool || c.status === "held" || c.status === "not_planned" || c.open_slots.length > 0,
    )
  );
}

/** The step's background: its device fit, held concepts and why Zoovi left slots open. */
function StepDetails({
  step,
  limits,
}: {
  step: ReviewStep;
  limits?: DeviceLimits;
}) {
  const node = step.node!;
  const held = node.concepts.filter((c) => c.status === "held" || c.status === "not_planned");
  const slots = node.concepts.flatMap((c) => c.open_slots.map((s) => ({ ...s, concept: c.title })));
  return (
    <div className="flex flex-col gap-3 rounded-2xl bg-white/70 px-4 py-3 text-[12.5px] text-[#1D6315]/75">
      <DeviceReadiness concepts={node.concepts} limits={limits} />
      {held.length > 0 && (
        <ul className="flex flex-col gap-1">
          {held.map((c) => (
            <li key={c.concept_key}>
              <span className="font-bold text-[#1D6315]">{c.title}</span>: {c.status === "held" ? "on hold" : "not planned"}
              {c.why ? `. ${c.why}` : ""}
            </li>
          ))}
        </ul>
      )}
      {slots.length > 0 && (
        <div>
          <p className="font-bold text-[#1D6315]">
            Why {slots.length} {slots.length === 1 ? "question slot is" : "question slots are"} still open
          </p>
          <ul className="mt-1 flex flex-col gap-0.5">
            {slots.map((s) => (
              <li key={s.slot}>
                {s.concept}: {s.detail}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
