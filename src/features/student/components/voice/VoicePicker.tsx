"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Loader2, Pause, Play, ThumbsUp } from "lucide-react";
import { Button } from "@/components/ui/Button";
import type { TutorVoice } from "@/constants/tutorVoices";
import { fetchVoices } from "@/features/student/services/voiceCatalogService";

/**
 * The tutor-voice picker's parts, shared by Profile (TutorVoiceControl) and onboarding (TutorStep), so a voice looks
 * and plays the same in both and a change here reaches both.
 */

export type VoicePreview = ReturnType<typeof useVoicePreview>;

/** The voice catalogue, fetched once per mount. */
export function useVoiceCatalogue() {
  const [voices, setVoices] = useState<TutorVoice[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    let cancelled = false;
    fetchVoices()
      .then((list) => { if (!cancelled) setVoices(list); })
      .catch((err: unknown) => { if (!cancelled) setError(err instanceof Error ? err.message : "Network error"); })
      .finally(() => { if (!cancelled) setLoaded(true); });
    return () => { cancelled = true; };
  }, []);
  return { voices, error, loaded };
}

/** The filter chips, only when the catalogue has more than one kind of voice to tell apart. */
export function voiceFilters(voices: TutorVoice[]): { key: VoiceFilter; label: string; count: number }[] {
  const counts = { female: 0, male: 0 };
  for (const v of voices) {
    const g = genderOf(v);
    if (g) counts[g] += 1;
  }
  return counts.female && counts.male
    ? [
        { key: "all", label: "All", count: voices.length },
        { key: "female", label: "Female", count: counts.female },
        { key: "male", label: "Male", count: counts.male },
      ]
    : [];
}

/** Filter chips plus the voice cards, as a radiogroup. */
export function VoiceGrid({
  voices,
  current,
  saving = null,
  preview,
  onChoose,
  columns = "sm:grid-cols-3",
  listClassName = "",
}: {
  voices: TutorVoice[];
  current: string;
  saving?: string | null;
  preview: VoicePreview;
  onChoose: (id: string) => void;
  columns?: string;
  /** Extra classes on the list (onboarding caps its height and scrolls it). */
  listClassName?: string;
}) {
  const [filter, setFilter] = useState<VoiceFilter>("all");
  const filters = voiceFilters(voices);
  const shown = filter === "all" || !filters.length ? voices : voices.filter((v) => genderOf(v) === filter);
  return (
    <>
      {filters.length > 1 && (
        <div role="group" aria-label="Show voices" className="flex flex-wrap gap-1.5">
          {filters.map((f) => (
            <Button
              key={f.key}
              size="sm"
              pill
              variant={filter === f.key ? "primary" : "outline"}
              aria-pressed={filter === f.key}
              onClick={() => setFilter(f.key)}
            >
              {f.label}{" "}
              <span className="tabular-nums opacity-60">{f.count}</span>
            </Button>
          ))}
        </div>
      )}
      <div role="radiogroup" aria-label="Tutor voices" className={`mt-3 grid grid-cols-1 gap-2 sm:gap-2.5 ${columns} ${listClassName}`}>
        {shown.map((voice) => (
          <VoiceCard
            key={voice.id}
            voice={voice}
            on={voice.id === current}
            saving={saving === voice.id}
            disabled={saving !== null}
            preview={preview}
            onChoose={() => onChoose(voice.id)}
          />
        ))}
      </div>
    </>
  );
}

export function nameOf(voice: TutorVoice) {
  return voice.is_default ? `${voice.label} (Default, recommended)` : voice.label;
}

/**
 * The voice we recommend: the catalogue's default (Ritu, the edtech speaker in English and Hindi, ADR 0036 amendment
 * 2026-12-16). Shown beside its "Default" tag wherever the voice is.
 */
export function RecommendedPill() {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-[var(--primary-soft)] px-2 py-0.5 text-[10.5px] font-bold text-[var(--primary)] ring-1 ring-[var(--primary)]/20">
      <ThumbsUp aria-hidden size={10} strokeWidth={2.5} />
      Recommended
    </span>
  );
}

export type VoiceFilter = "all" | "female" | "male";

/** The catalogue has no gender field; its descriptions say it ("An AI tutor voice: female."). Unknown stays unfiltered. */
export function genderOf(voice: TutorVoice): "female" | "male" | null {
  if (/\bfemale\b/i.test(voice.description)) return "female";
  if (/\bmale\b/i.test(voice.description)) return "male";
  return null;
}

/** The description, unless it only restates the gender the card already tags. */
function extraDescription(voice: TutorVoice): string | null {
  const text = voice.description.trim();
  return /^an ai tutor voice:\s*(fe)?male\.?$/i.test(text) || !text ? null : text;
}

/** Calm, on-brand tints so a grid of voices reads as distinct people rather than a column of identical rows. */
const MONOGRAM_TINTS = [
  { bg: "#E8F0CC", fg: "#287624" },
  { bg: "#EEF7C8", fg: "#4A5A12" },
  { bg: "#E3EEF8", fg: "#22507A" },
  { bg: "#F6E9DC", fg: "#7A4A1F" },
  { bg: "#EDE6F3", fg: "#5A3E77" },
];

function tintOf(id: string) {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return MONOGRAM_TINTS[h % MONOGRAM_TINTS.length];
}

export function VoiceCard({
  voice,
  on,
  saving,
  disabled,
  preview,
  onChoose,
}: {
  voice: TutorVoice;
  on: boolean;
  saving: boolean;
  disabled: boolean;
  preview: VoicePreview;
  onChoose: () => void;
}) {
  const playing = preview.playing?.id === voice.id && preview.playing.state === "playing";
  const tint = tintOf(voice.id);
  const gender = genderOf(voice);
  const extra = extraDescription(voice);
  return (
    <div
      className={`relative rounded-2xl transition ${
        on
          ? "bg-[var(--soft-surface)] ring-2 ring-[var(--primary)]"
          : "bg-white ring-1 ring-[var(--surface-border)] hover:ring-[var(--tutor-soft)] hover:shadow-[0_8px_20px_-14px_rgb(29_99_21/0.4)]"
      }`}
    >
      {/* eslint-disable-next-line no-restricted-syntax -- a radio inside a radiogroup: the whole card picks the voice. */}
      <button
        type="button"
        role="radio"
        aria-checked={on}
        aria-label={nameOf(voice)}
        onClick={onChoose}
        disabled={disabled}
        className="flex w-full items-center gap-2.5 rounded-2xl p-2.5 pr-12 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary-ring)] disabled:cursor-wait"
      >
        <span
          aria-hidden
          className="relative flex h-10 w-10 flex-none items-center justify-center rounded-full text-[16px] font-extrabold"
          style={{ background: tint.bg, color: tint.fg }}
        >
          {playing ? <SoundBars /> : voice.label.charAt(0).toUpperCase()}
          {(on || saving) && (
            <span className="absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-[var(--primary)] text-white ring-2 ring-white">
              {saving ? <Loader2 size={11} className="animate-spin" /> : <Check size={12} strokeWidth={3} />}
            </span>
          )}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[14px] font-bold text-[var(--ink)]">{voice.label}</span>
          <span className="mt-0.5 flex flex-wrap items-center gap-1">
            {gender && (
              <span className="rounded-full bg-[var(--canvas)] px-2 py-0.5 text-[10.5px] font-semibold capitalize text-[var(--text-mid)] ring-1 ring-[var(--surface-border)]">
                {gender}
              </span>
            )}
            {voice.is_default && (
              <>
                <span className="rounded-full bg-[var(--accent)] px-2 py-0.5 text-[10.5px] font-bold text-[var(--accent-ink)]">Default</span>
                <RecommendedPill />
              </>
            )}
          </span>
          {extra && <span className="mt-1 block text-[11.5px] leading-snug text-[var(--text-mid)]">{extra}</span>}
        </span>
      </button>

      <div className="absolute right-2.5 top-1/2 -translate-y-1/2">
        <PlayButton voice={voice} preview={preview} />
      </div>
    </div>
  );
}

/** Three bars bouncing in place of the monogram while that voice's sample plays. */
function SoundBars() {
  return (
    <span className="voice-bars flex h-4 items-end gap-[3px]">
      <span />
      <span />
      <span />
    </span>
  );
}

/** One audio element for every preview: starting a voice stops the one playing. */
export function useVoicePreview() {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState<{ id: string; state: "loading" | "playing" } | null>(null);

  useEffect(() => () => audioRef.current?.pause(), []);

  const stop = () => {
    audioRef.current?.pause();
    audioRef.current = null;
    setPlaying(null);
  };

  const toggle = (voice: TutorVoice) => {
    if (playing?.id === voice.id) return stop();
    audioRef.current?.pause();
    const audio = new Audio(voice.sample_url);
    audioRef.current = audio;
    setPlaying({ id: voice.id, state: "loading" });
    const settle = () => { if (audioRef.current === audio) setPlaying(null); };
    audio.oncanplay = () => { if (audioRef.current === audio) setPlaying({ id: voice.id, state: "playing" }); };
    audio.onended = settle;
    audio.onerror = settle;
    Promise.resolve(audio.play()).catch(settle);
  };

  return { playing, toggle, stop };
}

export function PlayButton({
  voice,
  preview,
}: {
  voice: TutorVoice;
  preview: VoicePreview;
}) {
  const state = preview.playing?.id === voice.id ? preview.playing.state : "idle";
  return (
    // eslint-disable-next-line no-restricted-syntax -- round icon-only play control beside a voice.
    <button
      type="button"
      onClick={() => preview.toggle(voice)}
      aria-label={state === "idle" ? `Play a sample of ${voice.label}` : `Stop the sample of ${voice.label}`}
      className={`flex h-9 w-9 flex-none items-center justify-center rounded-full bg-[var(--accent)] text-[var(--accent-ink)] shadow-[0_6px_14px_-8px_rgb(184_214_63/0.9)] transition hover:bg-[var(--accent-deep)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary-ring)]`}
    >
      {state === "loading" ? (
        <Loader2 size={15} className="animate-spin" />
      ) : state === "playing" ? (
        <Pause size={15} fill="currentColor" />
      ) : (
        <Play size={15} fill="currentColor" className="ml-0.5" />
      )}
    </button>
  );
}
