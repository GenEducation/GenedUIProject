import { useEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { sourcesService } from "../../services/sourcesService";
import { MAX_GUIDANCE, type StepQuestion } from "../../types/lesson";
import type { AddedAnswerKind, AddedQuestion } from "../../types/sources";
import { asLessonQuestion, refusal } from "../../utils/lessonReview";
import { blank, QuestionForm } from "./forms";
import { LessonQuestionText } from "./LessonQuestionText";

/** What a child can answer without typing, which is all a step takes. */
const KINDS: AddedAnswerKind[] = ["mcq", "multi_select", "matching", "blanks", "sequence", "grouping", "numeric"];
/** The server's limit on the suggestions it is told were turned down. */
const MAX_DECLINED = 10;

/**
 * One more question for a step: Zoovi suggests one, or the partner writes it. Accepting puts it in the lesson at once. A question
 * the device can't show says why first, and can still be added for the web.
 */
export function AddQuestion({
  sourceId,
  stepId,
  removed,
  busy,
  onWriting,
  onAccept,
  onClose,
}: {
  sourceId: string;
  stepId: string;
  /** Every question of the lesson taken out on this screen and not sent yet: they don't count as asked. */
  removed: string[];
  busy: boolean;
  /** Whether a question of the partner's own is open, which leaving the step would lose. */
  onWriting: (open: boolean) => void;
  /** Puts the question in the step: null once it is there, or why it was refused. */
  onAccept: (question: AddedQuestion) => Promise<string | null>;
  onClose: () => void;
}) {
  const [idea, setIdea] = useState("");
  const [shown, setShown] = useState<StepQuestion | null>(null);
  /** The question open in the form: Zoovi's being changed, or the partner's own. */
  const [writing, setWriting] = useState<AddedQuestion | null>(null);
  const [declined, setDeclined] = useState<string[]>([]);
  const [working, setWorking] = useState<"suggesting" | "checking" | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const over = idea.trim().length - MAX_GUIDANCE;

  // The step can be left while Zoovi is still writing: what comes back then belongs to nobody.
  const here = useRef(true);
  useEffect(() => {
    here.current = true;
    return () => {
      here.current = false;
    };
  }, []);

  const unsaved = writing !== null || working === "checking";
  useEffect(() => {
    onWriting(unsaved);
    return () => onWriting(false);
  }, [unsaved, onWriting]);

  const suggest = async (turnedDown: string[]) => {
    setWorking("suggesting");
    setProblem(null);
    try {
      const next = await sourcesService.suggestQuestion(sourceId, {
        node_id: stepId,
        ...(idea.trim() ? { idea: idea.trim() } : {}),
        declined: turnedDown,
        removed,
      });
      if (!here.current) return;
      setDeclined(turnedDown);
      setShown(next);
    } catch (e) {
      if (here.current) setProblem(refusal(e, "Zoovi couldn't think of a question right now. Try again, or write your own."));
    } finally {
      if (here.current) setWorking(null);
    }
  };

  const accept = async (question: AddedQuestion) => {
    setProblem(null);
    const why = await onAccept(question);
    if (why && here.current) setProblem(why);
  };

  /** The partner's own words: into the step when the device can show them, else they first see why it can't. */
  const own = async (question: AddedQuestion) => {
    setWorking("checking");
    setProblem(null);
    try {
      const checked = await sourcesService.checkQuestion(sourceId, stepId, question);
      if (!here.current) return;
      setWriting(null);
      setShown(checked);
      if (!checked.device_note) await accept(checked.question);
    } catch (e) {
      if (here.current) {
        setWriting(question);
        setProblem(refusal(e, "This question isn't complete yet. Check the question and its answer."));
      }
    } finally {
      if (here.current) setWorking(null);
    }
  };

  const wait = working !== null || busy;
  const alert = problem && (
    <p role="alert" className="mt-2 text-[13px] font-semibold text-red-700">
      {problem}
    </p>
  );

  if (writing)
    return (
      <div className="mt-3">
        <fieldset disabled={wait}>
          <QuestionForm
            initial={writing}
            sections={[]}
            concepts={[]}
            lockPlace
            kinds={KINDS}
            submitLabel="Add to this step"
            onDone={(q) => void own(q)}
            onCancel={() => {
              setProblem(null);
              setWriting(null);
            }}
          />
        </fieldset>
        {alert}
      </div>
    );

  if (working === "suggesting")
    return (
      <p className="mt-3 flex items-center gap-2 rounded-xl bg-[#F7F4EA] p-3 text-sm font-semibold text-[#1D6315]/70" role="status">
        <Loader2 size={16} className="animate-spin" aria-hidden /> Zoovi is writing a question…
      </p>
    );

  if (shown)
    return (
      <section aria-label="Suggested question" className="mt-3 rounded-2xl border-2 border-[#287624]/30 bg-white p-4">
        <LessonQuestionText question={asLessonQuestion(shown.question)} />
        {shown.device_note && (
          <p role="note" className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-[13px] font-semibold text-amber-900">
            {shown.device_note} Children would only see it on the web.
          </p>
        )}
        {alert}
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <Button size="sm" loading={busy} disabled={wait} onClick={() => void accept(shown.question)}>
            {shown.device_note ? "Add for web only" : "Accept"}
          </Button>
          <Button size="sm" variant="tertiary" disabled={wait} onClick={() => setWriting(shown.question)}>
            Edit
          </Button>
          <Button
            size="sm"
            variant="tertiary"
            disabled={wait}
            onClick={() => void suggest([...declined, shown.question.prompt].slice(-MAX_DECLINED))}
          >
            Try another
          </Button>
          <Button size="sm" variant="tertiary" disabled={wait} onClick={onClose}>
            Cancel
          </Button>
        </div>
      </section>
    );

  return (
    <div className="mt-3 rounded-xl bg-[#F7F4EA] p-3">
      <textarea
        autoFocus
        aria-label="What should the new question ask?"
        placeholder="What should it ask? Leave empty to let Zoovi choose."
        value={idea}
        rows={2}
        onChange={(e) => setIdea(e.target.value)}
        className="w-full resize-none rounded-lg border border-[#1D6315]/15 bg-white px-3 py-2 text-sm text-[#1D6315] outline-none focus-visible:border-[#287624]"
      />
      {alert}
      <div className="mt-2 flex flex-wrap items-center justify-end gap-2">
        {over > 0 && <span className="mr-auto text-xs font-bold text-red-700">Too long by {over}</span>}
        <Button size="sm" variant="tertiary" disabled={wait} onClick={onClose}>
          Cancel
        </Button>
        <Button
          size="sm"
          variant="tertiary"
          disabled={wait}
          onClick={() => {
            setProblem(null);
            setWriting({ ...blank("step", []), concept_key: "step", prompt: idea.trim() });
          }}
        >
          Write it myself
        </Button>
        <Button size="sm" disabled={wait || over > 0} onClick={() => void suggest(declined)}>
          Suggest a question
        </Button>
      </div>
    </div>
  );
}
