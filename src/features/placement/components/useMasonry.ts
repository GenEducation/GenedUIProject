"use client";

import { useCallback, useLayoutEffect, useMemo, useState, type CSSProperties } from "react";

/** Column count by the board's own width (the old container-query breakpoints). */
function columnsFor(width: number) {
  if (width >= 980) return 3;
  if (width >= 640) return 2;
  return 1;
}

/**
 * A "shortest column next" masonry for the question board. CSS columns fill one column top to bottom before the
 * next, so a short question could sit alone over empty space while the next one dropped below a tall map; here each
 * question goes into whichever column is shortest so far, in order.
 *
 * - **DOM order is the question order.** Items are positioned absolutely, so tab and screen-reader order stay Q1, Q2,
 *   Q3… whatever column a card lands in.
 * - **Columns are chosen once per block and column count.** Heights keep being measured (a card grows when it's marked
 *   unanswered, an answer wraps) and the cards below slide to fit, but nothing jumps to another column mid-answer.
 *
 * Each item needs `ref={attachItem}` and `data-masonry-key={key}`.
 */
export function useMasonry(keys: string[], gap = 16) {
  const [board, setBoard] = useState<HTMLDivElement | null>(null);
  const [width, setWidth] = useState(0);
  const [heights, setHeights] = useState<Record<string, number>>({});
  const [assignment, setAssignment] = useState<{ sig: string; cols: number[] } | null>(null);

  // The board's width (a ResizeObserver reports once as soon as it starts observing).
  useLayoutEffect(() => {
    if (!board || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    ro.observe(board);
    return () => ro.disconnect();
  }, [board]);

  // Each card's height, kept current.
  const observer = useMemo(
    () =>
      typeof ResizeObserver === "undefined"
        ? null
        : new ResizeObserver((entries) =>
            setHeights((prev) => {
              let next = prev;
              for (const e of entries) {
                const key = (e.target as HTMLElement).dataset.masonryKey;
                if (!key || !e.target.isConnected) continue;
                const h = e.borderBoxSize?.[0]?.blockSize ?? (e.target as HTMLElement).offsetHeight;
                if (prev[key] !== h) {
                  if (next === prev) next = { ...prev };
                  next[key] = h;
                }
              }
              return next;
            }),
          ),
    [],
  );
  useLayoutEffect(() => () => observer?.disconnect(), [observer]);
  const itemRef = useCallback(
    (el: HTMLElement | null) => {
      if (!el || !observer) return;
      observer.observe(el);
      return () => observer.unobserve(el);
    },
    [observer],
  );

  const columns = columnsFor(width);
  const sig = `${columns}#${keys.join("|")}`;
  const measured = keys.length > 0 && keys.every((k) => heights[k] !== undefined);

  // Choose the columns once everything in this block has a height: each card into the shortest column so far.
  // (Set during render, React's pattern for state derived from other state: it re-renders before painting.)
  if (measured && assignment?.sig !== sig) {
    const colHeights = new Array<number>(columns).fill(0);
    const cols = keys.map((k) => {
      const c = colHeights.indexOf(Math.min(...colHeights));
      colHeights[c] += heights[k] + gap;
      return c;
    });
    setAssignment({ sig, cols });
  }

  const cols = assignment?.sig === sig ? assignment.cols : keys.map((_, i) => i % columns);
  const colWidth = (width - gap * (columns - 1)) / columns;
  const colY = new Array<number>(columns).fill(0);
  const itemStyles: CSSProperties[] = keys.map((k, i) => {
    const c = cols[i] ?? 0;
    const top = colY[c];
    colY[c] += (heights[k] ?? 0) + gap;
    return { position: "absolute", top, left: c * (colWidth + gap), width: colWidth };
  });

  return {
    attachBoard: setBoard,
    attachItem: itemRef,
    /** Until the board has a width (first paint, or no ResizeObserver), the cards stay a plain stack. */
    ready: width > 0,
    boardStyle: { position: "relative", height: Math.max(0, Math.max(...colY) - gap) } as CSSProperties,
    itemStyles,
  };
}
