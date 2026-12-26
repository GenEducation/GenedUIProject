import { Check } from "lucide-react";
import type { LessonQuestion } from "../../types/lesson";
import { answerOf } from "../../utils/lessonReview";

/** A question with its answer, as the partner reads it. */
export function LessonQuestionText({ question }: { question: LessonQuestion }) {
  const { choices, words, lines } = answerOf(question);
  return (
    <>
      <p className="whitespace-pre-line text-[15.5px] font-semibold leading-snug">{question.prompt}</p>
      {choices && (
        <ul className="mt-2.5 grid gap-1.5 sm:grid-cols-2">
          {choices.map((c, k) => (
            <li
              key={k}
              className={`flex items-start gap-2 rounded-lg px-2.5 py-1.5 text-sm leading-snug ${c.right ? "bg-[#E8F0CC] font-bold" : "text-[#1D6315]/75"}`}
            >
              <Check size={15} className={`mt-0.5 shrink-0 ${c.right ? "" : "invisible"}`} aria-hidden />
              <span>
                {c.text}
                {c.right && <span className="sr-only"> (right answer)</span>}
              </span>
            </li>
          ))}
        </ul>
      )}
      {words && words.length > 0 && (
        <ul className="mt-2.5 flex flex-wrap gap-1.5" aria-label="Words to choose from">
          {words.map((w, k) => (
            <li key={k} className="rounded-lg border border-[#1D6315]/20 px-2.5 py-1 text-sm">
              {w}
            </li>
          ))}
        </ul>
      )}
      {lines && lines.length > 0 && (
        <ul className="mt-2.5 space-y-0.5 rounded-lg bg-[#E8F0CC] px-3 py-2 text-sm font-semibold" aria-label="Answer">
          {lines.map((l, k) => (
            <li key={k}>{l}</li>
          ))}
        </ul>
      )}
    </>
  );
}
