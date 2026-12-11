"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { getAuthToken } from "@/utils/authFetch";
import { useStudentStore } from "@/features/student/store/useStudentStore";
import { tutorStartsSpeaking } from "@/utils/speaker";
import { useLessonStore, type SpokenCheckMark } from "../useLessonStore";
import { languageLabel } from "./languages";
import { loadPipeline, type MicErrorKind, type PipelineEvent, type VoicePipelineInstance } from "./loadPipeline";
import { voiceTuning } from "./voiceTuning";

export type VoicePhase =
  | "connecting" // opening the microphone and the socket
  | "listening" // ready, waiting for the learner
  | "hearing" // the learner is speaking
  | "thinking" // the learner stopped; the tutor is preparing a reply
  | "speaking" // the tutor's audio is playing
  | "reconnecting"
  | "offline"; // voice ended for good; the lesson carries on in text

export interface VoiceSession {
  phase: VoicePhase;
  /** What the server is hearing right now (partial transcript), cleared once final. */
  heard: string;
  /** Microphone level, 0..1, for the waveform. */
  level: number;
  /** Why voice stopped, in words for the learner. */
  error: string | null;
  /** The learner muted the microphone: nothing is sent, and the server ignores what it would have heard. */
  muted: boolean;
  /** The language this session was opened in (the server never swaps it), null until one is chosen. */
  language: string | null;
  /** Mute or unmute (absent when there's no live session). Muting only silences the microphone; the tutor keeps speaking. */
  setMuted?: (muted: boolean) => void;
  /** Push to talk: the learner's press and release, not the automatic detector, decide when they are heard. */
  pushToTalk: boolean;
  /** The push-to-talk button is held down. */
  held: boolean;
  setPushToTalk?: (on: boolean) => void;
  /** Start / end speaking in push to talk; safe to call at any time (ignored with no live session, while muted or while the tutor speaks). */
  press?: () => void;
  release?: () => void;
}

const MIC_ERRORS: Record<MicErrorKind, string> = {
  denied: "Microphone access was blocked. Allow it in your browser to talk.",
  no_device: "No microphone was found.",
  busy: "Another app is using the microphone.",
  unsupported: "This browser can't use the microphone here.",
  failed: "The microphone couldn't start.",
};

/** The phases in which the tutor is in conversation, so read-aloud on a step that is not a reading step waits. */
const IN_CONVERSATION: ReadonlySet<VoicePhase> = new Set(["hearing", "thinking", "speaking"]);

/** How long a screen action's reply is waited for before the socket may follow the lesson to its next step anyway. */
const AWAIT_REPLY_MS = 8000;

/** Phases in which the socket is up and a screen action sent now reaches the server. */
const VOICE_CARRIES: ReadonlySet<VoicePhase> = new Set(["listening", "hearing", "thinking", "speaking"]);
const STARTING: VoiceSession = { phase: "connecting", heard: "", level: 0, error: null, muted: false, language: null, pushToTalk: false, held: false };

/** The capture worklet's RMS is in int16 units; ordinary speech sits around 1–3k. */
const RMS_FULL_SCALE = 2600;

/** The gateway's voice socket, from the API base URL. */
export function voiceSocketUrl(apiBase = process.env.NEXT_PUBLIC_API_URL ?? ""): string {
  return `${apiBase.replace(/\/$/, "").replace(/^http/, "ws")}/v1/voice`;
}

/**
 * The live voice session for the lesson (backend `voice_wire_v1` over the
 * gateway's `/v1/voice`), while `active`. The audio path itself is the
 * backend's reference client (`public/voice/`); this maps what it reports onto
 * the lesson: spoken replies become turns in the same store as typed ones. A session
 * is opened in one `language`; choosing another ends it and opens a new one.
 */
export function useVoiceSession(active: boolean, language: string | null): VoiceSession {
  const instanceId = useLessonStore((s) => s.instanceId);
  // The server binds a voice session to the node named at `init` and checks every turn against it, so the session follows the
  // lesson by reconnecting: moving to a new node ends the old socket (which cancels the old reply) and opens one for the new node,
  // whose opening the server then speaks (backend ADR 0025: a fresh `init`, no resume).
  const activeNodeId = useLessonStore((s) => s.instance?.active_node?.instance_node_id ?? null);
  const [session, setSession] = useState<VoiceSession>(STARTING);
  // A state_changed frame can move the lesson before the source node's final audio has drained. Keep the socket bound to
  // that source node until playback finishes; reconnecting sooner cancels the feedback the learner is still hearing.
  const [sessionNodeId, setSessionNodeId] = useState(activeNodeId);
  // A screen action sent on this socket waits for its reply here: an answer that finished the step is reacted to on its own
  // step, so the socket moves on only once that reply has started (or, if it never does, after a while).
  const [awaitingReply, setAwaitingReply] = useState(false);
  useEffect(() => {
    if (!awaitingReply) return;
    const giveUp = setTimeout(() => setAwaitingReply(false), AWAIT_REPLY_MS);
    return () => clearTimeout(giveUp);
  }, [awaitingReply]);
  useEffect(() => {
    if (activeNodeId === sessionNodeId || awaitingReply) return;
    if (sessionNodeId === null || session.phase === "listening" || session.phase === "offline") {
      setSessionNodeId(activeNodeId);
    }
  }, [activeNodeId, session.phase, sessionNodeId, awaitingReply]);
  const pipelineRef = useRef<VoicePipelineInstance | null>(null);
  // Hold to talk is the student's own setting, the same one Profile's "Voice activation" shows and changes.
  const pushToTalk = useStudentStore((s) => s.voicePrefs.listenMode === "ptt");
  const [held, setHeld] = useState(false);
  // The press handlers read the latest of these without being recreated.
  const live = useRef({ muted: false, phase: session.phase, held: false, pushToTalk });
  useEffect(() => {
    live.current = { ...live.current, muted: session.muted, phase: session.phase, pushToTalk };
  }, [session.muted, session.phase, pushToTalk]);
  const setTutorVoiceBusy = useLessonStore((s) => s.setTutorVoiceBusy);
  useEffect(() => {
    setTutorVoiceBusy(active && IN_CONVERSATION.has(session.phase));
  }, [active, session.phase, setTutorVoiceBusy]);
  useEffect(() => () => setTutorVoiceBusy(false), [setTutorVoiceBusy]);

  const release = useCallback(() => {
    if (!live.current.held) return;
    live.current.held = false;
    setHeld(false);
    try {
      pipelineRef.current?.release();
    } catch {
      // the session ended under the learner's finger
    }
  }, []);

  const press = useCallback(() => {
    const { muted, phase, held: already, pushToTalk: on } = live.current;
    const pipeline = pipelineRef.current;
    // Pressing while the tutor speaks is allowed: it is how the learner interrupts (the server confirms a barge-in from what it hears,
    // backend ADR 0017). Nothing is sent while muted or before the session is up.
    if (!pipeline || !on || muted || already || phase === "offline" || phase === "connecting" || phase === "reconnecting") return;
    try {
      pipeline.press();
    } catch {
      return;
    }
    live.current.held = true;
    setHeld(true);
  }, []);

  const setPushToTalk = useCallback(
    (on: boolean) => {
      release();
      // Saved to the student's voice preferences, so Profile shows the same choice (and remembers it for next time).
      useStudentStore.getState().setListenMode(on ? "ptt" : "continuous");
      try {
        pipelineRef.current?.setMode(on ? "hold" : "auto");
      } catch {
        // applied when the next session opens
      }
    },
    [release],
  );

  /** Activities holding the conversation's microphone (a passage playing, a spoken answer recording): it stays off meanwhile. */
  const holds = useRef(0);
  /** The microphone is off while the learner muted it or an activity holds it; the server ignores what it would have heard. */
  const applyMic = useCallback((pipeline: VoicePipelineInstance, muted: boolean) => {
    const off = muted || holds.current > 0;
    pipeline.worker?.postMessage({ t: "send", msg: { type: "mute", muted: off } });
    if (pipeline.track) pipeline.track.enabled = !off;
  }, []);

  const setMuted = useCallback((muted: boolean) => {
    const pipeline = pipelineRef.current;
    if (!pipeline) return;
    if (muted) release();
    // Tell the server (voice_wire_v1 `mute`), and stop the track so no audio leaves the page while muted.
    applyMic(pipeline, muted);
    live.current.muted = muted;
    setSession((s) => ({ ...s, muted, level: muted ? 0 : s.level }));
  }, [release, applyMic]);

  useEffect(() => {
    const store = useLessonStore.getState();
    const startNode = sessionNodeId;
    if (!active || !language || !instanceId || !startNode) return;
    let pipeline: VoicePipelineInstance | null = null;
    let closed = false;
    /** The learner's last final words, waiting for the reply they start. */
    let pendingLearnerText: string | null = null;
    /** How the chat answers the screen action last sent, until its spoken reply starts. */
    let screenFallback: (() => void) | null = null;
    const turnByResponse = new Map<number, string>();
    /**
     * Per tutor reply: the check it may be reading aloud, whether its audio began, and whether it was cut off. Only a reply
     * whose audio began and played to its end confirms the check (backend ADR 0035 decision 5); a barge-in, a mute, a failed
     * or cancelled reply and a reconnect confirm nothing.
     */
    const replies = new Map<number, { mark: SpokenCheckMark | null; began: boolean; cut: boolean; drained?: boolean; completed?: boolean }>();
    let currentReply: number | null = null;
    /** Per reply, the seq of the last sentence the learner heard to its end: a cut reply keeps only those in the chat. */
    const heardThrough = new Map<number, number>();
    const keepHeard = (no: number) => {
      const turnId = turnByResponse.get(no);
      if (turnId) store.voiceTurnHeard(turnId, heardThrough.get(no) ?? 0);
      heardThrough.delete(no);
    };
    const cutAllReplies = () => replies.forEach((r) => (r.cut = true));
    const update = (patch: Partial<VoiceSession>) => !closed && setSession((s) => ({ ...s, ...patch }));
    /** The server refused this language: that message stays, whatever the dropped socket reports next. */
    let refused = false;
    const goOffline = (error: string) => !refused && update({ phase: "offline", error, level: 0 });

    const onEvent = (e: PipelineEvent) => {
      switch (e.t) {
        case "capture":
          update({ level: Math.min(1, e.rms / RMS_FULL_SCALE) });
          break;
        case "ui":
          if ((e.ev === "speaking" && e.on) || e.ev === "first_sample") {
            tutorStartsSpeaking(); // the tutor's voice always has the speaker: any read-aloud stops
            const reply = replies.get(e.responseNo ?? currentReply ?? -1);
            if (reply) reply.began = true;
          } else if (e.ev === "segment_ended" && e.responseNo !== undefined && e.segmentSeq !== undefined) {
            heardThrough.set(e.responseNo, Math.max(heardThrough.get(e.responseNo) ?? 0, e.segmentSeq));
          } else if (e.ev === "drained" || e.ev === "stopped") {
            const no = e.responseNo ?? currentReply ?? -1;
            // Cut off: the chat keeps what was heard, as the tutor's memory does (backend HEARD_TEACHER_TEXT); never words unsaid.
            if (e.ev === "stopped") keepHeard(no);
            else heardThrough.delete(no);
            const reply = replies.get(no);
            if (reply) {
              reply.drained = e.ev === "drained" && reply.began && !reply.cut;
              const turnId = turnByResponse.get(no);
              if (reply.drained && reply.completed && turnId) {
                void store.contentPlaybackEnded(turnId).catch(() => {});
                replies.delete(no);
              } else if (!reply.drained) replies.delete(no);
              // `drained`: the audio played to its end. `stopped`: it was cut off (barge-in, mute, cancel): nothing is confirmed.
              void store.checkPlaybackEnded(reply.mark, e.ev === "drained" && reply.began && !reply.cut);
            }
          }
          if (e.ev === "utterance_start") update({ phase: "hearing" });
          else if (e.ev === "utterance_end") update({ phase: "thinking" });
          else if (e.ev === "speaking") update({ phase: e.on ? "speaking" : "listening" });
          else if (e.ev === "drained" || e.ev === "stopped") update({ phase: "listening" });
          break;
        case "status":
          if (e.state === "reconnecting") {
            cutAllReplies(); // audio from the lost session never counts
            // A screen action the lost session never answered is answered in the chat (a reconnect is a fresh session).
            const inChat = screenFallback;
            screenFallback = null;
            setAwaitingReply(false);
            inChat?.();
            update({ phase: "reconnecting" });
          }
          else if (e.state === "reconnected") update({ phase: "listening" });
          else if (e.state === "gave_up" || e.state === "worker_error") goOffline("Voice disconnected. You can keep going in the chat.");
          break;
        case "mic":
          if (e.event === "track_ended") goOffline("The microphone stopped.");
          break;
        case "server": {
          const m = e.msg;
          if (m.type === "ready") {
            // The session id answers and deliveries are bound to; a reconnect brings a new one and the visible check is confirmed again.
            store.setVoiceSession(m.session_id);
            // The screen's picks and reactions are answered aloud in this conversation (voice_wire_v1 `screen_action`).
            store.setVoiceLink({
              act: (action, learnerText, inChat) => {
                // A socket that is closed or reconnecting would lose it: the chat answers instead.
                if (closed || !pipeline?.worker || !VOICE_CARRIES.has(live.current.phase)) {
                  inChat();
                  return;
                }
                pendingLearnerText = learnerText;
                screenFallback = inChat;
                setAwaitingReply(true);
                pipeline.worker.postMessage({ t: "send", msg: { type: "screen_action", request_id: crypto.randomUUID(), ...action } });
              },
              hold: (on) => {
                holds.current = Math.max(0, holds.current + (on ? 1 : -1));
                if (!closed && pipeline) applyMic(pipeline, live.current.muted);
              },
              report: (event, detail) => {
                if (!closed) pipeline?.diag?.(event, detail ?? {});
              },
            });
            update({ phase: "listening", error: null });
          }
          else if (m.type === "transcript") {
            if (m.kind === "final") {
              pendingLearnerText = m.text.trim() || null;
              update({ heard: "" });
            } else update({ heard: m.text });
          } else if (m.type === "response_started") {
            screenFallback = null;
            setAwaitingReply(false);
            turnByResponse.set(m.response_no, m.turn_id);
            replies.set(m.response_no, { mark: store.spokenCheckAtStart(), began: false, cut: false });
            currentReply = m.response_no;
            store.voiceTurnStarted(m.turn_id, pendingLearnerText);
            pendingLearnerText = null;
          } else if (m.type === "teacher_event") store.voiceTurnEvent(m.event);
          else if (m.type === "response_ended") {
            if (m.reason !== "completed") {
              const reply = replies.get(m.response_no);
              if (reply) reply.cut = true;
              // Cut before any of it played: none of it was said.
              if ((m.reason === "interrupted" || m.reason === "cancelled") && reply && !reply.began) keepHeard(m.response_no);
            }
            const turnId = turnByResponse.get(m.response_no);
            if (turnId) store.voiceTurnEnded(turnId, m.reason);
            const playback = replies.get(m.response_no);
            if (playback) {
              playback.completed = m.reason === "completed";
              if (playback.completed && playback.drained && !playback.cut && turnId) {
                void store.contentPlaybackEnded(turnId).catch(() => {});
                replies.delete(m.response_no);
              } else if (!playback.completed) replies.delete(m.response_no);
            }
          } else if (m.type === "error" && m.code === "screen_action_unavailable") {
            // The server could not take the screen's action on this session: answered in the chat, never dropped.
            const inChat = screenFallback;
            screenFallback = null;
            pendingLearnerText = null;
            setAwaitingReply(false);
            inChat?.();
          } else if (m.type === "error" && m.code === "language_not_enabled") {
            goOffline(`Voice isn't available in ${languageLabel(language)} (${language}) right now. Choose another language, or keep going in the chat.`);
            refused = true;
          } else if (m.type === "error" && m.fatal) goOffline("Voice stopped. You can keep going in the chat.");
          break;
        }
      }
    };

    void (async () => {
      try {
        const { VoicePipeline } = await loadPipeline();
        if (closed) return;
        pipeline = new VoicePipeline({
          url: voiceSocketUrl(),
          // The gateway reads the account token from the subprotocols, never from a URL a log would keep.
          protocols: ["gened-companion-v1", `companion-token.${getAuthToken()}`],
          init: { language, instance_id: instanceId, instance_node_id: startNode, device: navigator.userAgent.slice(0, 150) },
          // Echo-aware by default: the learner may interrupt, and a sound the tutor's own echo explains never starts a turn.
          ...voiceTuning(),
          onEvent,
        });
        await pipeline.start();
        pipelineRef.current = pipeline;
        if (live.current.pushToTalk) pipeline.setMode("hold");
      } catch (error) {
        const kind = (error as { kind?: MicErrorKind })?.kind;
        goOffline(kind && kind in MIC_ERRORS ? MIC_ERRORS[kind] : "Voice couldn't start. You can keep going in the chat.");
      }
    })();

    return () => {
      closed = true;
      cutAllReplies();
      store.setVoiceLink(null);
      holds.current = 0;
      setAwaitingReply(false);
      store.setVoiceSession(null);
      pipelineRef.current = null;
      live.current.held = false;
      setHeld(false);
      void pipeline?.close().catch(() => undefined);
      setSession(STARTING); // the next session starts from scratch
    };
    // The server takes the language and the node once, at `init`: a new one reconnects with it.
  }, [active, instanceId, language, sessionNodeId, applyMic]);

  return { ...session, language, setMuted, pushToTalk, held, setPushToTalk, press, release };
}
