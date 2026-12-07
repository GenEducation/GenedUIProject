"use client";

import { readAloudAvailable } from "@/utils/speaker";
import { useLessonStore } from "../useLessonStore";

/**
 * Whether a read-aloud button may start now. A reading step (one with a `reading_role`: a chapter read from a passage) keeps it
 * at all times; any other step waits while the tutor is in conversation: a voice reply heard, prepared or spoken, or a reply
 * still streaming. Whatever the step, the tutor starting to speak stops what is playing.
 */
export function useReadAloudAvailable(): boolean {
  const readingStep = useLessonStore((s) => !!s.payload?.node.reading_role);
  const tutorBusy = useLessonStore((s) => s.tutorVoiceBusy || s.turns.some((t) => t.status === "streaming"));
  return readAloudAvailable({ readingStep, tutorBusy });
}
