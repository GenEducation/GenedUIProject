"use client";

import { useRef, useState } from "react";
import { AlertCircle, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { usePlacementStore } from "../store/usePlacementStore";
import { ItemRenderer } from "./items/ItemRenderer";
import { PlacementHeader } from "./PlacementHeader";
import { PlacementIntro } from "./PlacementIntro";
import { PlacementCompleteView } from "./PlacementCompleteView";
import { PlacementProgressRail } from "./PlacementProgressRail";
import type { PlacementItem } from "../types/placement";
import { MomentArt } from "@/components/shared/MomentArt";
import { ERROR_ART } from "@/features/student/theme/momentArt";
import { useMasonry } from "./useMasonry";

/** "Q3", "Q3 and Q7", "Q3, Q7 and Q9" — the same item's own "Q{n}" label the card shows. */
function formatQuestionList(items: PlacementItem[]): string {
  const labels = items.map((it) => `Q${it.index + 1}`);
  if (labels.length === 1) return labels[0];
  if (labels.length === 2) return `${labels[0]} and ${labels[1]}`;
  return `${labels.slice(0, -1).join(", ")} and ${labels[labels.length - 1]}`;
}

/**
 * The placement test's content, drawn inside the onboarding trail (OnboardingTrail owns the screen, the focus trap
 * and the scroll lock). It has no way to close: placement is mandatory, and a graded item a student can dismiss
 * mid-answer is an item they lose.
 *
 * **Item screens are a "shortest column next" masonry (useMasonry), not a grid or CSS columns.** A block mixes item
 * types of very different heights (a short mcq next to a tall chart or map). A grid row would be as tall as its tallest
 * cell; CSS columns fill one column before the next, leaving a short card alone over empty space while the next one
 * drops under a tall map. Each card instead goes into whichever column is shortest, in order, with DOM order kept as
 * the question order. One column when narrow, two, then three when there's room, measured on the board itself, not
 * the window, so it fits whatever sits beside it.
 *
 * **Only the content region scrolls.** Each phase's content wrapper needs both `flex-1` and `min-h-0`, or its
 * intrinsic height grows past the card's ceiling and the footer's Next/Finish button is clipped.
 */
export function PlacementContent({ studentId, subjects }: { studentId: string; subjects: string[] }) {
  const phase = usePlacementStore((s) => s.phase);
  const currentBlock = usePlacementStore((s) => s.currentBlock);
  const currentIndex = usePlacementStore((s) => s.currentIndex);
  const totalItems = usePlacementStore((s) => s.totalItems);
  const totalBlocks = usePlacementStore((s) => s.totalBlocks);
  const draftResponses = usePlacementStore((s) => s.draftResponses);
  const errorMessage = usePlacementStore((s) => s.errorMessage);
  const isSubmitting = usePlacementStore((s) => s.isSubmitting);
  const grade = usePlacementStore((s) => s.grade);
  const board = usePlacementStore((s) => s.board);
  const startedAt = usePlacementStore((s) => s.startedAt);
  const completedAt = usePlacementStore((s) => s.completedAt);

  const startOrResume = usePlacementStore((s) => s.startOrResume);
  const setItemDraft = usePlacementStore((s) => s.setItemDraft);
  const goNext = usePlacementStore((s) => s.goNext);
  const finish = usePlacementStore((s) => s.finish);
  const reset = usePlacementStore((s) => s.reset);

  const [isStarting, setIsStarting] = useState(false);
  // The block whose Next/Finish was pressed with questions unanswered: its unanswered cards are marked until the
  // student moves on. Keyed by block, so the next block starts unmarked.
  const [checkedBlock, setCheckedBlock] = useState<number | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  // Every remaining item in the block, in the block's own fixed order.
  const remainingItems = currentBlock ? currentBlock.items.slice(currentBlock.answered) : [];
  const { attachBoard, attachItem, ready: boardReady, boardStyle, itemStyles } = useMasonry(
    remainingItems.map((it) => it.item_id),
  );

  const isLastBlock = currentBlock ? currentBlock.block_index >= totalBlocks - 1 : false;
  const missingItems = remainingItems.filter((it) => draftResponses[it.item_id] === undefined);
  const blockComplete = remainingItems.length > 0 && missingItems.length === 0;
  const showMissing = !!currentBlock && checkedBlock === currentBlock.block_index && missingItems.length > 0;

  // Next/Finish stays pressable: with questions unanswered it sends nothing, marks them and brings the first into view.
  const handleNext = () => {
    if (!currentBlock) return;
    if (blockComplete) {
      void goNext();
      return;
    }
    setCheckedBlock(currentBlock.block_index);
    const first = missingItems[0];
    const card = first && panelRef.current?.querySelector<HTMLElement>(`[data-item-id="${CSS.escape(first.item_id)}"]`);
    if (!card) return;
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    card.scrollIntoView?.({ behavior: reduced ? "auto" : "smooth", block: "center" });
    card.focus({ preventScroll: true });
  };

  const handleStart = async () => {
    setIsStarting(true);
    await startOrResume(studentId);
    setIsStarting(false);
  };

  return (
    <div ref={panelRef} aria-label="Placement test" className="placement-theme flex min-h-0 flex-1 flex-col">
      {phase === "intro" && (
        <div className="overflow-y-auto flex-1 min-h-0">
          <PlacementIntro
            totalItems={totalItems}
            subjects={subjects}
            grade={grade}
            board={board}
            isStarting={isStarting}
            onStart={handleStart}
          />
        </div>
      )}

      {phase === "item" && currentBlock && (
        <div className="flex flex-col min-h-0 flex-1">
          <div className="px-6 sm:px-10 pt-6 pb-4 shrink-0 space-y-4">
            <PlacementHeader />
            <PlacementProgressRail currentIndex={currentIndex} totalItems={totalItems} />
          </div>

          {/* The scroll box and the board are two elements: the board takes the height its columns need and the
              outer box scrolls. */}
          <div className="px-6 sm:px-10 pb-6 overflow-y-auto flex-1 min-h-0">
          <div ref={attachBoard} className={boardReady ? "" : "space-y-4"} style={boardReady ? boardStyle : undefined}>
            {remainingItems.map((item, i) => (
              <div
                key={item.item_id}
                ref={attachItem}
                data-masonry-key={item.item_id}
                data-item-id={item.item_id}
                // Focused (not tabbable) when Next finds it unanswered, so a screen reader lands on it.
                tabIndex={-1}
                aria-label={`Question ${item.index + 1}`}
                className="outline-none rounded-xl"
                style={boardReady ? itemStyles[i] : undefined}
              >
                <ItemRenderer
                  item={item}
                  value={draftResponses[item.item_id] ?? null}
                  onChange={(response) => setItemDraft(item.item_id, response)}
                  disabled={isSubmitting}
                  missing={showMissing && draftResponses[item.item_id] === undefined}
                />
              </div>
            ))}
          </div>
          </div>

          <div
            className="px-6 sm:px-10 py-5 shrink-0 border-t flex flex-wrap items-center justify-between gap-4"
            style={{ borderColor: "var(--pl-border)" }}
          >
            {/* A send that failed leaves the student exactly where
                they were; pressing the button again re-sends the
                same block, which the backend treats as a no-op.
                Otherwise, while the block is incomplete, name the
                exact questions still blocking Next/Finish — "answer
                Q18, Q20" is something a student can act on. Pressing
                the button with questions missing turns this red and
                marks those cards. The
                static hint is the fallback once nothing is missing,
                so the footer isn't empty space either way. */}
            <p
              className="m-0 flex items-center gap-1.5 text-[12px]"
              role="alert"
              style={{
                color: showMissing && !errorMessage ? "var(--pl-danger)" : "var(--pl-ink-mid)",
                fontWeight: showMissing && !errorMessage ? 700 : 500,
              }}
            >
              {showMissing && !errorMessage && <AlertCircle size={14} strokeWidth={2.4} className="shrink-0" aria-hidden="true" />}
              {errorMessage
                ? `${errorMessage} Tap the button again.`
                : missingItems.length > 0
                  ? `Answer ${formatQuestionList(missingItems)} to continue.`
                  : "Questions are tailored to your grade and curriculum."}
            </p>

            <Button
              variant="primary"
              size="lg"
              loading={isSubmitting}
              // Every item in the block needs an answer — there is no
              // skip, and no partial submit — but the button stays
              // pressable so pressing it can show what's missing.
              disabled={isSubmitting}
              onClick={handleNext}
              trailingIcon={<ArrowRight size={18} strokeWidth={2.4} />}
            >
              {isLastBlock ? "Finish" : "Next"}
            </Button>
          </div>
        </div>
      )}

      {phase === "complete" && (
        <div className="overflow-y-auto flex-1 min-h-0">
          <PlacementCompleteView
            subjectCount={subjects.length}
            totalItems={totalItems}
            grade={grade}
            board={board}
            startedAt={startedAt}
            completedAt={completedAt}
            onContinue={finish}
          />
        </div>
      )}

      {phase === "error" && (
        <div className="flex-1 flex flex-col items-center justify-center px-6 sm:px-10 py-14 text-center">
          {/* A house of cards, one card slipped out. */}
          <MomentArt art={ERROR_ART} width={210} float className="mb-4" />
          <h2 className="m-0 font-extrabold text-[22px]" style={{ color: "var(--pl-primary)" }}>
            We couldn&apos;t load your test
          </h2>
          <p className="mt-3 mb-0 max-w-[40ch] text-[15px]" style={{ color: "var(--pl-ink-mid)" }}>
            {errorMessage}
          </p>
          <div className="mt-8 w-full max-w-[280px]">
            {/* Back to "not checked": the onboarding flow checks the status again straight away. */}
            <Button variant="primary" size="lg" fullWidth onClick={reset}>
              Try again
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
