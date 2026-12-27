"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { visualsService } from "../services/visualsService";
import type { VisualSummary } from "../types/visuals";

/** While a new picture is being drawn, the lesson's pictures are read again this often. */
export const LESSON_REDRAW_POLL_MS = 12_000;

/** A picture of the lesson. With `redraw`, one the partner sent back: its new version is being drawn, or couldn't be. */
export type LessonPicture = VisualSummary & { redraw?: { state: "drawing" | "failed"; failure: string | null } };

/** Accepted pictures first, then the waiting ones, newest first; a new version takes the place of the one it replaces. */
async function readPictures(sourceId: string): Promise<LessonPicture[]> {
  const of = (state: VisualSummary["state"]) => visualsService.listCandidates({ source_id: sourceId, state, limit: 200 });
  const [waiting, accepted, rejected, redraws] = await Promise.all([
    of("pending"),
    of("accepted"),
    of("rejected"),
    visualsService.redraws([sourceId]),
  ]);
  const sentBack = rejected.flatMap((p): LessonPicture[] => {
    // Newest request first: an earlier try that failed no longer counts.
    const last = redraws.find((r) => r.candidate_id === p.id);
    if (last?.state === "queued" || last?.state === "drawing") return [{ ...p, redraw: { state: "drawing", failure: null } }];
    return last?.state === "failed" ? [{ ...p, redraw: { state: "failed", failure: last.failure } }] : [];
  });
  const earlier = new Map(rejected.map((p) => [p.id, p]));
  const firstDrawn = (p: VisualSummary): number => {
    const before = p.parent_id ? earlier.get(p.parent_id) : undefined;
    return before ? firstDrawn(before) : Date.parse(p.created_at);
  };
  return [...accepted, ...[...waiting, ...sentBack].sort((a, b) => firstDrawn(b) - firstDrawn(a))];
}

/** A chapter's pictures, read again on their own while a new one is being drawn. */
export function useLessonPictures(sourceId: string) {
  const [pictures, setPictures] = useState<LessonPicture[]>([]);
  const turn = useRef(0);

  const reload = useCallback(async () => {
    const mine = ++turn.current;
    const found = await readPictures(sourceId);
    // An answer that a later read has overtaken would bring back what was just sent.
    if (mine === turn.current) setPictures(found);
  }, [sourceId]);

  const drawing = pictures.some((p) => p.redraw?.state === "drawing");
  useEffect(() => {
    if (!drawing) return;
    const timer = setInterval(() => {
      // A failed read keeps what is shown; the next one tries again.
      if (!document.hidden) reload().catch(() => {});
    }, LESSON_REDRAW_POLL_MS);
    return () => clearInterval(timer);
  }, [drawing, reload]);

  return { pictures, reload };
}
