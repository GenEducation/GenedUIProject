"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { CircleCheck, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { SketchButton } from "./SketchButton";
import type { LessonActivity } from "@/features/student/learner/types";
import { browserOralDeps, canCaptureAudio, INITIAL_ORAL, OralAnswerSession, type OralState } from "../check/oralAnswer";
import { useSessionLanguage, useUiText } from "../i18n";
import { fetchActivityAudio } from "../reading/passageAudio";
import { useReadAloudAvailable } from "../reading/useReadAloudAvailable";
import { useSegmentAudio } from "../reading/useSegmentAudio";
import type { ActivityAttempt } from "../types";
import { useLessonStore } from "../useLessonStore";

const titles = { write: "Writing", speak: "Speaking", read_aloud: "Read aloud", listen: "Listening" };

/** ``setAside``: the learner could not do it after the tutor's help, so the step went on without it; it stays open to try. */
export function ActivityCard({ nodeId, activity, setAside = false }: { nodeId: string; activity: LessonActivity; setAside?: boolean }) {
  const instanceId = useLessonStore((state) => state.instanceId);
  const submit = useLessonStore((state) => state.submitActivity);
  const afterActivity = useLessonStore((state) => state.afterActivity);
  const oralContext = useLessonStore((state) => state.oralContext);
  // A voice conversation stays on through the activity: the learner can ask the tutor about it. While a passage plays or a
  // spoken answer records, the activity holds the conversation's microphone, so neither is heard as a message.
  const voiceLink = useLessonStore((state) => state.voiceLink);
  const tutorBusy = useLessonStore((state) => state.tutorVoiceBusy);
  const language = useSessionLanguage();
  const t = useUiText();
  const promptId = useId();
  const answerId = useId();
  const [text, setText] = useState("");
  const [practising, setPractising] = useState(false);
  const [sending, setSending] = useState(false);
  const [heardPassage, setHeardPassage] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [voice, setVoice] = useState<OralState>(INITIAL_ORAL);
  const request = useRef<{ id: string; text: string } | null>(null);
  const oral = useRef<OralAnswerSession | null>(null);
  const reported = useRef<string | null>(null);
  const audioDeps = useMemo(() => ({
    fetchAudio: (instance: string, item: string) => fetchActivityAudio(instance, nodeId, item, language),
    createAudio: () => new Audio(),
    objectUrl: (blob: Blob) => URL.createObjectURL(blob),
    revokeUrl: (url: string) => URL.revokeObjectURL(url),
  }), [nodeId, language]);
  const onPassageEnded = useCallback(() => setHeardPassage(true), []);
  const audio = useSegmentAudio(instanceId, activity.item_id, 1, audioDeps, onPassageEnded);
  const readAloud = useReadAloudAvailable();
  useEffect(() => {
    const session = new OralAnswerSession(browserOralDeps, setVoice);
    oral.current = session;
    return () => {
      session.cancel();
      oral.current = null;
    };
  }, []);

  function showAttempt(result: ActivityAttempt) {
    if (result.attempted) {
      setPractising(false);
      setText("");
      setNotice("Answer saved.");
    } else {
      setNotice(
        result.not_attempted_reason === "no_speech" ? "I couldn't hear you. Please try again."
          : result.not_attempted_reason === "off_task" ? "Try answering the activity in your own words."
          : "Give a little more detail and try again.",
      );
    }
  }

  useEffect(() => {
    const result = voice.activityResult;
    if (!result || reported.current === result.id) return;
    reported.current = result.id;
    void afterActivity(nodeId, result.id, result.heard).then(() => showAttempt(result), () => {
      reported.current = null;
      setNotice("Your answer was saved. Try loading the feedback again.");
    });
  }, [afterActivity, nodeId, voice.activityResult]);

  const sendText = async () => {
    if (!text.trim() || sending) return;
    if (request.current?.text !== text) request.current = { id: crypto.randomUUID(), text };
    setNotice(null);
    setSending(true);
    try {
      const result = await submit(nodeId, activity.item_id, text, request.current.id);
      if (result) {
        request.current = null;
        showAttempt(result);
      }
    } catch {
      setNotice("The answer could not be confirmed. Try again.");
    } finally {
      setSending(false);
    }
  };

  const startSpeaking = () => {
    const context = oralContext();
    if (!context) return;
    setNotice(null);
    audio.stop();
    oral.current?.start({
      instanceId: context.instanceId, itemId: activity.item_id, sessionId: context.sessionId,
      expectedRevision: context.revision, language, activity: { nodeId, requestId: crypto.randomUUID() },
    });
  };

  const busy = ["starting", "recording", "sending"].includes(voice.phase);
  const holdsMic = busy || audio.phase === "playing";
  useEffect(() => {
    if (!holdsMic || !voiceLink) return;
    voiceLink.hold(true);
    return () => voiceLink.hold(false);
  }, [holdsMic, voiceLink]);
  const listening = activity.mode === "listen";
  const later = setAside && !activity.attempted;
  const showInput = (!activity.attempted && !later) || practising;
  const canAnswer = !listening || heardPassage;
  // Done: a slim row, so the step's question beside it keeps the dock's room. The whole prompt stays one tap away.
  if (!showInput)
    return (
      <section
        aria-label={`${titles[activity.mode]} activity, ${later ? t("activityLater") : "done"}`}
        className="lesson-sketch-sm mb-3 flex items-center gap-3 bg-[var(--ls-sage)] px-3 py-2 text-[var(--ls-ink)]"
      >
        {!later && <CircleCheck size={20} className="shrink-0 text-[var(--ls-primary)]" aria-hidden />}
        <div className="min-w-0 flex-1">
          <p className="text-[12px] font-semibold text-[var(--ls-ink-mid)]">{titles[activity.mode]} · {later ? t("activityLater") : "done"}</p>
          <p className="truncate text-[14px] leading-snug" title={activity.prompt}>{activity.prompt}</p>
        </div>
        <SketchButton
          type="button"
          variant="tertiary"
          className="!min-h-9 shrink-0 !px-2 !text-[15px]"
          onClick={() => {
            setNotice(null);
            setHeardPassage(false);
            setPractising(true);
          }}
        >
          {later ? t("activityTryIt") : <><RotateCcw size={14} aria-hidden /> Practice again</>}
        </SketchButton>
      </section>
    );
  return (
    <section className="lesson-sketch mb-3 p-4 text-[var(--ls-ink)]" aria-labelledby={promptId}>
      <div className="text-xs font-semibold text-[var(--ls-ink-mid)]">{titles[activity.mode]}</div>
      <h2 id={promptId} className="lesson-hand mt-1 text-xl font-bold">{activity.prompt}</h2>
      {showInput && (
        <div className="mt-3 space-y-3">
          {activity.mode === "read_aloud" && activity.passage && (
            <blockquote className="whitespace-pre-wrap border-l-2 pl-3">{activity.passage}</blockquote>
          )}
          {listening && (
            <>
              <Button size="sm" type="button" disabled={audio.phase === "loading" || busy || (audio.phase !== "playing" && !readAloud)} onClick={() => {
                if (audio.phase === "playing") audio.pause();
                else audio.play();
              }}>
                {audio.phase === "playing" ? "Pause passage" : "Play passage"}
              </Button>
              {audio.problem && <p role="alert">The passage could not be played. Try again.</p>}
            </>
          )}
          {canAnswer && (activity.mode === "write" || listening) && (
            <form className="space-y-2" onSubmit={(event) => { event.preventDefault(); void sendText(); }}>
              <label className="block" htmlFor={answerId}>{t("yourAnswer")}</label>
              <textarea id={answerId} rows={3} maxLength={4000} value={text} disabled={sending || busy}
                onChange={(event) => setText(event.target.value)}
                className="w-full rounded border border-[var(--ls-ink-mid)] bg-transparent p-2" />
              <Button size="sm" type="submit" disabled={sending || busy || !text.trim()}>Send answer</Button>
            </form>
          )}
          {canAnswer && (
            <div className="flex flex-wrap items-center gap-2">
              {voice.phase === "recording" ? (
                <Button size="sm" type="button" onClick={() => oral.current?.finish()}>{t("spokenDone")}</Button>
              ) : (
                <Button size="sm" type="button" disabled={busy || sending || !canCaptureAudio() || audio.phase === "playing" || (!!voiceLink && tutorBusy)}
                  onClick={startSpeaking}>{listening ? "Answer aloud" : activity.mode === "write" ? t("activitySayIt") : t("spokenStart")}</Button>
              )}
              {busy && <Button size="sm" type="button" onClick={() => oral.current?.cancel()}>Cancel</Button>}
              <span role="status">
                {voice.phase === "starting" ? t("spokenStarting") : voice.phase === "recording" ? t("spokenRecording")
                  : voice.phase === "sending" ? "Sending answer…" : null}
              </span>
              {voice.phase === "failed" && <p role="alert">The spoken answer could not be sent. Try again.</p>}
              {!canCaptureAudio() && !listening && activity.mode !== "write" && <p role="status">{t(activity.mode === "speak" ? "activityNoMic" : "spokenNoMic")}</p>}
              {voice.activityResult && reported.current === null && (
                <Button size="sm" type="button" onClick={() => {
                  const result = voice.activityResult;
                  if (result) void afterActivity(nodeId, result.id, result.heard).then(() => showAttempt(result), () => {});
                }}>Load feedback</Button>
              )}
            </div>
          )}
        </div>
      )}
      {notice && <p role="status" className="mt-2">{notice}</p>}
    </section>
  );
}

export function CompletedActivities() {
  const completed = useLessonStore((state) => state.instance?.completed_nodes);
  const nodes = completed?.filter((node) => node.activities?.length);
  if (!nodes?.length) return null;
  return (
    <details className="lesson-sketch my-3 p-4">
      <summary className="cursor-pointer font-semibold">Practise completed activities</summary>
      {nodes.map((node) => (
        <div key={node.instance_node_id} className="mt-3">
          <h2 className="mb-2 text-sm font-semibold">{node.title}</h2>
          {node.activities?.map((activity) => (
            <ActivityCard key={activity.item_id} nodeId={node.instance_node_id} activity={activity} />
          ))}
        </div>
      ))}
    </details>
  );
}


/** An activity already attempted on a content-led lesson: folded to one line, with the card one click away to try it again. */
export function FoldedActivity({ children }: { children: React.ReactNode }) {
  const t = useUiText();
  const [open, setOpen] = useState(false);
  if (open) return <>{children}</>;
  return (
    <div className="mb-2 flex items-center justify-between rounded border px-3 py-2 text-[14px]" data-testid="activity-folded">
      <span>{t("activityDone")}</span>
      <Button variant="tertiary" size="sm" onClick={() => setOpen(true)}>{t("activityTryAgain")}</Button>
    </div>
  );
}

type Placement = Array<{ item_id: string; status: "open" | "done" | "set_aside" | "not_yet" | "unrelated" }> | null | undefined;

/** How each activity of the step is drawn now: shown, folded (attempted, or set aside) or not at all (not yet taught, or unrelated). */
export function placeActivities<T extends { item_id: string }>(activities: T[] | undefined, placement: Placement) {
  return (activities ?? []).flatMap((activity) => {
    const status = placement?.find((p) => p.item_id === activity.item_id)?.status ?? "open";
    if (status === "not_yet" || status === "unrelated") return [];
    return [{ activity, folded: status !== "open", setAside: status === "set_aside" }];
  });
}
