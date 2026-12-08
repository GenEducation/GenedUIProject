/**
 * Who has the speaker. The tutor's voice always wins: the moment it starts, every read-aloud player stops, and its highlight
 * with it. Read-aloud players take turns: starting one stops the one before it. Nothing here plays sound; each player says how
 * it stops, and asks before it starts.
 */

export type ReadAloudPlayer = { stop: () => void };

let reading: ReadAloudPlayer | null = null;

/** A read-aloud player is about to play: the one before it, if another, stops. */
export function claimReadAloud(player: ReadAloudPlayer): void {
  const before = reading;
  reading = player;
  if (before && before !== player) before.stop();
}

/** The player finished or was stopped: it no longer has the speaker. */
export function releaseReadAloud(player: ReadAloudPlayer): void {
  if (reading === player) reading = null;
}

/** Whether this player still has the speaker (a load that finishes after it lost it must not play). */
export function holdsReadAloud(player: ReadAloudPlayer): boolean {
  return reading === player;
}

/** The tutor starts speaking: whatever is being read aloud stops. */
export function tutorStartsSpeaking(): void {
  const playing = reading;
  reading = null;
  playing?.stop();
}

/**
 * Whether a read-aloud button may start now. A reading step (a chapter read from a passage) keeps it at all times, and the tutor
 * starting to speak still stops it; any other step allows it only while the tutor is idle (not speaking, preparing a reply or
 * hearing the learner).
 */
export function readAloudAvailable({ readingStep, tutorBusy }: { readingStep: boolean; tutorBusy: boolean }): boolean {
  return readingStep || !tutorBusy;
}
