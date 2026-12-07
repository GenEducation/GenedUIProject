/**
 * audioPlayerService.ts
 * Implements Wave 1 & Wave 3 audio transport contracts.
 *
 * Rules:
 * - SSE is the control plane (directives / events) — this file owns the DATA plane (audio bytes)
 * - Only ONE active playback session at a time
 * - Frontend owns playback lifecycle; backend owns audio generation
 * - Streams audio/mpeg from GET /audio/tts?directive_id=<uuid>
 * - It is a read-aloud player: the tutor's voice starting stops it, highlight and all (`@/utils/speaker`)
 */

import { authFetch } from "@/utils/authFetch";
import { asError } from "@/utils/errors";
import { claimReadAloud, releaseReadAloud } from "@/utils/speaker";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") || "";

export type PlaybackState =
  | "idle"
  | "loading"
  | "buffering"
  | "playing"
  | "paused"
  | "stopped"
  | "completed"
  | "error";

export interface PlaybackCallbacks {
  onStateChange?: (state: PlaybackState) => void;
  onComplete?: (directiveId: string) => void;
  onError?: (directiveId: string, message: string) => void;
}

class AudioPlayerService {
  private audioCtx: AudioContext | null = null;
  private sourceNode: AudioBufferSourceNode | null = null;
  private activeDirectiveId: string | null = null;
  private playbackState: PlaybackState = "idle";
  private startedAt = 0;
  private pausedAt = 0;
  private callbacks: PlaybackCallbacks = {};
  private readonly speaker = { stop: () => this.stop() };

  private getOrCreateContext(): AudioContext {
    if (!this.audioCtx || this.audioCtx.state === "closed") {
      this.audioCtx = new AudioContext();
    }
    // Resume a suspended context (browser autoplay policy)
    if (this.audioCtx.state === "suspended") {
      this.audioCtx.resume();
    }
    return this.audioCtx;
  }

  private setState(state: PlaybackState) {
    this.playbackState = state;
    this.callbacks.onStateChange?.(state);
  }

  /** Pause current playback by suspending the AudioContext */
  async pause() {
    if (this.playbackState !== "playing" || !this.audioCtx) return;
    await this.audioCtx.suspend();
    this.setState("paused");
  }

  /** Resume a paused playback */
  async resume() {
    if (this.playbackState !== "paused" || !this.audioCtx) return;
    await this.audioCtx.resume();
    this.setState("playing");
  }

  /** Stop any current playback (Wave 1: single active playback rule) */
  stop() {
    try {
      this.sourceNode?.stop();
    } catch {
      // already stopped
    }
    releaseReadAloud(this.speaker);
    this.sourceNode = null;
    this.activeDirectiveId = null;
    this.setState("stopped");
  }

  /** Play TTS audio for a given directive_id. Stops any existing playback first. */
  async play(
    directiveId: string,
    callbacks: PlaybackCallbacks
  ): Promise<void> {
    // Enforce single active playback rule (Wave 1 §3.1)
    if (this.activeDirectiveId && this.activeDirectiveId !== directiveId) {
      this.stop();
    }

    this.callbacks = callbacks;
    claimReadAloud(this.speaker);
    this.activeDirectiveId = directiveId;
    this.setState("loading");

    try {
      const ctx = this.getOrCreateContext();

      const response = await authFetch(
        `${API_BASE_URL}/english/audio/tts?directive_id=${directiveId}`
      );

      if (!response.ok) {
        // Wave 4: fail fast, emit skill_error equivalent
        this.setState("error");
        callbacks.onError?.(directiveId, `TTS fetch failed: ${response.status}`);
        return;
      }

      this.setState("buffering");

      const arrayBuffer = await response.arrayBuffer();
      const audioBuffer = await ctx.decodeAudioData(arrayBuffer);

      // Guard: another play() may have taken over while we were fetching
      if (this.activeDirectiveId !== directiveId) return;

      const source = ctx.createBufferSource();
      source.buffer = audioBuffer;
      source.connect(ctx.destination);

      source.onended = () => {
        if (this.activeDirectiveId !== directiveId) return;
        this.setState("completed");
        callbacks.onComplete?.(directiveId);
      };

      this.sourceNode = source;
      this.startedAt = ctx.currentTime;
      this.pausedAt = 0;
      source.start(0);
      this.setState("playing");
    } catch (err) {
      if (this.activeDirectiveId === directiveId) {
        this.setState("error");
        callbacks.onError?.(directiveId, asError(err).message || "Playback error");
      }
    }
  }

  /** Play a single word/syllable TTS (Mode 2 — tap on difficult word) */
  async playWord(directiveId: string, word: string, slow = false, grade = 5): Promise<void> {
    this.stop();
    claimReadAloud(this.speaker);
    this.activeDirectiveId = directiveId;
    this.setState("loading");

    try {
      const ctx = this.getOrCreateContext();
      // Spec: GET /audio/word-tts?word={word}&grade={grade}&slow={bool}
      const url = word
        ? `${API_BASE_URL}/english/audio/word-tts?word=${encodeURIComponent(word)}&grade=${grade}&slow=${slow}`
        : `${API_BASE_URL}/english/audio/word-tts?directive_id=${directiveId}`;
      const response = await authFetch(url);
      if (!response.ok) {
        this.setState("error");
        return;
      }
      this.setState("buffering");
      const arrayBuffer = await response.arrayBuffer();
      const audioBuffer = await ctx.decodeAudioData(arrayBuffer);
      if (this.activeDirectiveId !== directiveId) return;
      const source = ctx.createBufferSource();
      source.buffer = audioBuffer;
      source.connect(ctx.destination);
      source.onended = () => {
        if (this.activeDirectiveId === directiveId) {
          this.setState("completed");
          this.activeDirectiveId = null;
        }
      };
      this.sourceNode = source;
      this.startedAt = ctx.currentTime;
      source.start(0);
      this.setState("playing");
    } catch {
      this.setState("error");
    }
  }

  getState(): PlaybackState {
    return this.playbackState;
  }

  getActiveDirectiveId(): string | null {
    return this.activeDirectiveId;
  }

  /** Call on route change / tab unload to clean up (Wave 1 §3.2) */
  destroy() {
    this.stop();
    this.setState("idle");
    try {
      this.audioCtx?.close();
    } catch {
      // ignore
    }
    this.audioCtx = null;
  }
}

// Singleton — one player for the whole session
export const audioPlayerService = new AudioPlayerService();
