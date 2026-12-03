"use client";

import { motion } from "framer-motion";
import { Copy, Check, Volume2, VolumeX, Loader2 } from "lucide-react";
import Image from "next/image";
import { ChatMessage } from "../store/useStudentStore";
import React, { useRef, useState } from "react";
import { MarkdownRenderer } from "./MarkdownRenderer";
import { useSmoothStream } from "@/hooks/useSmoothStream";
import { ActivityRenderer } from "./ActivityRenderer";
import { MessageElements } from "./MessageElements";
import { ChapterOptionPicker } from "./ChapterOptionPicker";
import { StudentAvatar } from "./StudentAvatar";
import { useStudentStore } from "../store/useStudentStore";

// ── Web Speech API TTS hook ───────────────────────────────────────────────────
type SpeakState = "idle" | "loading" | "speaking";

function stripMarkdown(text: string): string {
  return text
    .replace(/```[\s\S]*?```/g, "") // code blocks
    .replace(/`[^`]*`/g, "")        // inline code
    .replace(/!\[.*?\]\(.*?\)/g, "") // images
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1") // links → label only
    .replace(/#{1,6}\s+/g, "")      // headings
    .replace(/\*\*([^*]+)\*\*/g, "$1") // bold
    .replace(/\*([^*]+)\*/g, "$1")  // italic
    .replace(/_{1,2}([^_]+)_{1,2}/g, "$1") // underscore bold/italic
    .replace(/~~([^~]+)~~/g, "$1")  // strikethrough
    .replace(/^\s*[-*+]\s+/gm, "")  // unordered list bullets
    .replace(/^\s*\d+\.\s+/gm, "")  // ordered list numbers
    .replace(/^\s*>\s+/gm, "")      // blockquotes
    .replace(/\n{2,}/g, ". ")       // paragraph breaks → pause
    .replace(/\n/g, " ")
    .trim();
}

function useReadAloud(text: string) {
  const [state, setState] = React.useState<SpeakState>("idle");
  const utteranceRef = React.useRef<SpeechSynthesisUtterance | null>(null);

  const toggle = React.useCallback(() => {
    if (typeof window === "undefined" || !window.speechSynthesis) return;

    if (state === "speaking") {
      window.speechSynthesis.cancel();
      setState("idle");
      return;
    }

    window.speechSynthesis.cancel();
    setState("loading");

    const clean = stripMarkdown(text);

    // Voices ranked by pleasantness — first match wins.
    // Ordered: neural/natural cloud voices → quality OS voices → any English.
    const VOICE_PRIORITY = [
      // Windows neural Indian English female (Win 11+)
      "Microsoft Neerja Online (Natural) - English (India)",
      "Microsoft Neerja - English (India)",
      // Chrome Indian English female
      "Google हिन्दी",      // Chrome Hindi — Indian accent
      "Google Indian English",
      // macOS Indian English
      "Lekha",             // macOS en-IN female, clear Indian accent
      "Rishi",             // macOS en-IN male fallback
      // Broader fallbacks — still prefer female
      "Google UK English Female",
      "Samantha",
      "Microsoft Aria Online (Natural) - English (United States)",
      "Microsoft Jenny Online (Natural) - English (United States)",
      "Microsoft Zira Desktop - English (United States)",
      "Google US English",
    ];

    const pickVoice = (voices: SpeechSynthesisVoice[]) => {
      for (const name of VOICE_PRIORITY) {
        const match = voices.find((v) => v.name === name);
        if (match) return match;
      }
      // Last resort: prefer en-IN female, then any English female, then any English
      return (
        voices.find((v) => v.lang === "en-IN" && v.name.toLowerCase().includes("female")) ||
        voices.find((v) => v.lang === "en-IN") ||
        voices.find((v) => v.lang.startsWith("en") && v.name.toLowerCase().includes("female")) ||
        voices.find((v) => v.lang.startsWith("en")) ||
        null
      );
    };

    const speak = (voices: SpeechSynthesisVoice[]) => {
      const utterance = new SpeechSynthesisUtterance(clean);
      // Slightly slower rate + natural pitch feels warmer and less robotic
      utterance.rate = 1.1;
      utterance.pitch = 1.05;
      utterance.volume = 1;

      const voice = pickVoice(voices);
      if (voice) utterance.voice = voice;

      utterance.onstart = () => setState("speaking");
      utterance.onend = () => setState("idle");
      utterance.onerror = () => setState("idle");

      utteranceRef.current = utterance;
      window.speechSynthesis.speak(utterance);
    };

    const voices = window.speechSynthesis.getVoices();
    if (voices.length > 0) {
      speak(voices);
    } else {
      // Chrome loads voices asynchronously on first call
      window.speechSynthesis.onvoiceschanged = () => {
        window.speechSynthesis.onvoiceschanged = null;
        speak(window.speechSynthesis.getVoices());
      };
    }
  }, [state, text]);

  // Cleanup on unmount
  React.useEffect(() => {
    return () => {
      if (utteranceRef.current) window.speechSynthesis?.cancel();
    };
  }, []);

  return { state, toggle };
}

interface ChatMessageBubbleProps {
  message: ChatMessage;
  isStreaming?: boolean;
  onOptionSelect?: (option: string) => void;
}

// Messages whose typing replay has already played once (across remounts in
// this session) — prevents re-typing on revisit. Keyed by message.id.
const replayedMessageIds = new Set<string>();

const SmoothMarkdown = ({ content, isStreaming }: { content: string; isStreaming: boolean }) => {
  const displayedText = useSmoothStream(content, isStreaming, 15);
  return <MarkdownRenderer content={displayedText} showToolbar={!isStreaming} />;
};

export const ChatMessageBubble = React.memo(
  ({ message, isStreaming, onOptionSelect }: ChatMessageBubbleProps) => {
    const isUser = message.sender === "user";
    // The safety gate withheld the tutor's turn and sent this instead. Warm amber, not
    // warning-red: the child asked something the tutor is steering away from, and the
    // product's job at that moment is to redirect them kindly, not to make them feel
    // caught. Distinct from a normal reply because it IS distinct — treating it as
    // ordinary tutor speech is how a redirect gets mistaken for an answer.
    const isSafetyRedirect = !isUser && !!message.isSafetyRedirect;
    // Only the student's turn and a redirect sit on a surface; an ordinary
    // tutor reply runs free in the page.
    const isBoxed = isUser || isSafetyRedirect;
    const [copied, setCopied] = useState(false);
    // The student's profile avatar, for their own turns only.
    const userAvatarId = useStudentStore((st) => st.avatarId);

    // Decide once per mount (render-time ref latch, StrictMode-safe) whether
    // this message should replay its typing effect: the finalized greeting
    // from a deferred-navigation new-session send usually mounts after its
    // stream already finished, so isStreaming alone would render it instantly.
    const replayRef = useRef<boolean | null>(null);
    if (replayRef.current === null) {
      replayRef.current = !!message.replayTyping && !replayedMessageIds.has(message.id);
      if (replayRef.current) replayedMessageIds.add(message.id);
    }
    const effectiveStreaming = !!isStreaming || replayRef.current;

    // While replaying, options/extras below the bubble must wait for the
    // typing effect to finish rather than appearing alongside it. Starts
    // "finished" immediately for non-replay messages (no-op elsewhere).
    const [replayFinished, setReplayFinished] = useState(() => !replayRef.current);

    // Apply elegant streaming buffer if this is the active streaming message
    const displayedText = useSmoothStream(message.text, effectiveStreaming, 15);

    // Markdown-only path (no elements): flip replayFinished once the typed
    // text has caught up to the full message text.
    const hasElements = !!message.elements && message.elements.length > 0;
    React.useEffect(() => {
      if (!replayRef.current || replayFinished || hasElements) return;
      if (displayedText.length >= message.text.length) setReplayFinished(true);
    }, [displayedText, message.text, hasElements, replayFinished]);

    // Read-aloud via Web Speech API (AI messages only)
    const { state: speakState, toggle: toggleSpeak } = useReadAloud(message.text);

    const handleCopy = () => {
      navigator.clipboard.writeText(message.text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    };

    return (
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ type: "spring", stiffness: 400, damping: 30 }}
        className={`flex ${isUser ? "justify-end" : "justify-start"} items-start gap-3 w-full`}
      >
        {/* AI avatar */}
        {!isUser && (
          <div className="relative flex-shrink-0 mt-0.5">
            {isStreaming && (
              <div className="absolute -inset-[3px] rounded-full border-[2px] border-transparent border-t-[var(--tutor)] border-r-[var(--tutor)] animate-spin" style={{ animationDuration: '1s' }} />
            )}
            <div className="rounded-full overflow-hidden relative z-10 bg-white" style={{ border: "1px solid #E7E2D2", width: "clamp(32px, 8vw, 40px)", height: "clamp(32px, 8vw, 40px)" }}>
              <Image src="/brand/zoovi-mark.png" alt="Zoovi" width={40} height={40} className="object-contain w-full h-full p-[22%]" draggable={false} />
            </div>
            {/* The tutor's presence spark — a teal dot ringed in canvas, the
                same "Nia is here" mark the lesson screen uses. */}
            <span
              aria-hidden="true"
              className={`absolute z-20 rounded-full ${isStreaming ? "animate-pulse" : ""}`}
              style={{ right: -1, bottom: -1, width: 11, height: 11, background: "var(--tutor)", border: "2px solid var(--canvas)", boxShadow: "0 0 0 1px rgba(40,118,36,0.18)" }}
            />
          </div>
        )}

        <div className={`${isUser ? "max-w-[85%]" : "min-w-0 flex-1"} space-y-2 ${isUser ? "items-end" : "items-start"} flex flex-col`}>
          {/* Message Content Bin */}
          {(isStreaming || message.statusText || message.text.length > 0 || (message.elements && message.elements.length > 0)) && (
            <div
              data-testid="message-surface"
              data-boxed={isBoxed ? "true" : "false"}
              className={`leading-relaxed text-[13px] sm:text-[15px] w-full ${
                isBoxed ? "px-4 py-3 sm:px-6 sm:py-5" : "py-1 sm:py-2"
              }`}
              style={{
                // An ordinary tutor reply carries no card: it is long-form
                // content (prose, sketches, graphs, widgets) that reads as part
                // of the page rather than as a chat bubble. Only the student's
                // turn and a safety redirect keep a surface.
                borderRadius: isBoxed ? "1.75rem" : undefined,
                borderTopRightRadius: isUser ? 6 : undefined,
                borderTopLeftRadius: isSafetyRedirect ? 6 : undefined,
                // The learner's turn sits on the soft deep-ocean surface under ink —
                // the lesson screen's learner bubble — so deep ocean stays reserved
                // for the tutor and the send action.
                background: isUser ? "var(--soft-surface)" : isSafetyRedirect ? "#FFF8EC" : undefined,
                color: isUser ? "var(--ink)" : isSafetyRedirect ? "#7C4A11" : "#1D6315",
                border: isSafetyRedirect ? "1px solid #F3D9AE" : "none",
                boxShadow: isUser
                  ? "0 1px 2px rgba(29,99,21,0.04), 0 6px 18px -12px rgba(40,118,36,0.35)"
                  : isSafetyRedirect
                    ? "0 1px 4px rgba(0,0,0,0.05)"
                    : "none",
                // Scoped to color/shadow only — `transition-all` here used to
                // tween the bubble's width on every revealed character
                // (the column is shrink-to-fit up to max-w-[85%]), making the
                // bubble visibly lag the streamed text.
                transition: "background-color 0.3s ease, border-color 0.3s ease, box-shadow 0.3s ease",
              }}
            >
              {message.text.length === 0 && !message.statusText && !message.elements && isStreaming ? (
                <span style={{ color: "#7D8C73", fontWeight: 500 }} className="animate-pulse">Processing...</span>
              ) : message.statusText && message.text.length === 0 && (!message.elements || message.elements.length === 0) ? (
                <span style={{ color: "#7D8C73", fontWeight: 500 }} className="animate-pulse">
                  {message.statusText}
                </span>
              ) : message.elements && message.elements.length > 0 ? (
                <MessageElements
                  elements={message.elements}
                  isStreaming={effectiveStreaming}
                  toolStatus={message.toolStatus}
                  onAllRevealed={() => setReplayFinished(true)}
                />
              ) : (
                <MarkdownRenderer content={displayedText} showToolbar={!isUser && !isStreaming} />
              )}

              {/* Render Activities if present */}
              {message.actions && message.actions.length > 0 && (
                <div className="mt-4">
                  {message.actions.map((action, idx) => (
                    <ActivityRenderer
                      key={`${action.activity_id}-${idx}`}
                      action={action}
                      isCompleted={!isStreaming && idx === 0 && !!(message.text && message.sender === 'ai')}
                    />
                  ))}
                </div>
              )}
            </div>
          )}

          <div className={`flex items-center gap-3 ${isBoxed ? "px-2" : "px-0"}`}>
            <span style={{ fontSize: "clamp(9px, 2vw, 11px)", fontWeight: 700, color: "#94A28A", textTransform: "uppercase", letterSpacing: "0.06em" }}>{message.timestamp}</span>
            {isUser && (
              <button aria-label="Copy message"
                onClick={handleCopy}
                style={{ width: 28, height: 28, borderRadius: 8, background: "transparent", border: "none", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", color: "#7D8C73" }}
                className="transition-all hover:bg-[var(--soft-surface)] hover:text-[var(--tutor)]"
              >
                {copied ? <Check size={14} className="text-[var(--tutor)]" /> : <Copy size={14} />}
              </button>
            )}
          </div>

          {/* AI message extras — held back until replay typing (if any) finishes */}
          {!isUser && !isStreaming && replayFinished && (
            <div className={`space-y-3 w-full ${isBoxed ? "px-1" : "px-0"}`}>
              {/* Option chips */}
              {message.options && message.options.length > 0 && (
                <ChapterOptionPicker
                  options={message.options}
                  onSelect={(opt) => onOptionSelect?.(opt)}
                />
              )}

              {/* Feedback row — clipboard + read aloud */}
              <div className="flex items-center gap-2">
                <button aria-label="Copy message"
                  onClick={handleCopy}
                  style={{ width: 32, height: 32, borderRadius: 10, background: "transparent", border: "none", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", color: "#7D8C73", transition: "all 0.2s" }}
                  className="hover:bg-[var(--soft-surface)] hover:text-[var(--tutor)]"
                >
                  {copied ? <Check size={15} className="text-[var(--tutor)]" /> : <Copy size={15} />}
                </button>

                {/* Read-aloud speaker button */}
                <button
                  onClick={toggleSpeak}
                  title={speakState === "speaking" ? "Stop reading" : "Read aloud"}
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: 10,
                    background: speakState === "speaking" ? "var(--soft-surface)" : "transparent",
                    border: "none",
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    color: speakState === "speaking" ? "var(--tutor)" : "#7D8C73",
                    transition: "all 0.2s",
                  }}
                  className="hover:bg-[var(--soft-surface)] hover:text-[var(--tutor)]"
                >
                  {speakState === "loading" ? (
                    <Loader2 size={15} className="animate-spin text-[var(--tutor)]" />
                  ) : speakState === "speaking" ? (
                    <VolumeX size={15} />
                  ) : (
                    <Volume2 size={15} />
                  )}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* The student's own turn, using their profile avatar — the tutor keeps
            its own identity on the other side. */}
        {isUser && (
          <div
            className="flex-shrink-0 mt-0.5 rounded-full overflow-hidden hidden sm:block"
            style={{ border: "1px solid #E7E2D2", width: 32, height: 32 }}
          >
            <StudentAvatar id={userAvatarId} size={32} />
          </div>
        )}
      </motion.div>
    );
  }
);

ChatMessageBubble.displayName = "ChatMessageBubble";

