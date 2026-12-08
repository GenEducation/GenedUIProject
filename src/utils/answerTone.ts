/**
 * The short tone an answer on screen gets in a voice lesson: the learner hears at once whether it was right, before the tutor's
 * spoken reaction (which takes a moment to prepare) says why. A tone, never words: the tutor is the only voice. It takes the
 * speaker like a read-aloud player, so the tutor starting to speak cuts it off (`@/utils/speaker`).
 */
import { claimReadAloud, releaseReadAloud, type ReadAloudPlayer } from "./speaker";

export type AnswerTone = "right" | "not_quite";

/** Two rising notes for right, one soft low note for not quite (Hz, seconds from the start). */
const NOTES: Record<AnswerTone, { hz: number; at: number; length: number }[]> = {
  right: [
    { hz: 660, at: 0, length: 0.12 },
    { hz: 880, at: 0.11, length: 0.18 },
  ],
  not_quite: [{ hz: 330, at: 0, length: 0.22 }],
};
const VOLUME = 0.12;

let context: AudioContext | null = null;

function audioContext(): AudioContext | null {
  if (context) return context;
  const Ctor = typeof window === "undefined" ? undefined : (window.AudioContext ?? (window as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext);
  if (!Ctor) return null;
  try {
    context = new Ctor();
  } catch {
    return null;
  }
  return context;
}

/** Play the tone for an answer's outcome. Silent where the browser has no Web Audio; never throws. */
export function playAnswerTone(tone: AnswerTone): void {
  const ctx = audioContext();
  if (!ctx) return;
  try {
    if (ctx.state === "suspended") void ctx.resume().catch(() => undefined);
    const out = ctx.createGain();
    out.gain.value = VOLUME;
    out.connect(ctx.destination);
    const start = ctx.currentTime + 0.01;
    let end = start;
    for (const note of NOTES[tone]) {
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = note.hz;
      const from = start + note.at;
      const to = from + note.length;
      env.gain.setValueAtTime(0, from);
      env.gain.linearRampToValueAtTime(1, from + 0.015);
      env.gain.exponentialRampToValueAtTime(0.001, to);
      osc.connect(env).connect(out);
      osc.start(from);
      osc.stop(to);
      end = Math.max(end, to);
    }
    const player: ReadAloudPlayer = { stop: () => out.disconnect() };
    claimReadAloud(player);
    setTimeout(() => {
      out.disconnect();
      releaseReadAloud(player);
    }, Math.ceil((end - ctx.currentTime) * 1000) + 50);
  } catch {
    // A tone is a nicety: a browser that refuses it loses nothing the tutor won't say.
  }
}
