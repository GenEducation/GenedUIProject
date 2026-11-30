"use client";

import { motion, useReducedMotion } from "framer-motion";
import { Check, DoorOpen, Flag, Footprints, Mic, Tag, type LucideIcon } from "lucide-react";
import { STUDENT_COLORS as C } from "@/features/student/theme/colors";

/** The five stops, in order, with where each sits on the path (viewBox 1000×142). */
export const TRAIL_STOPS: { key: string; label: string; Icon: LucideIcon; x: number; y: number }[] = [
  { key: "welcome", label: "Welcome", Icon: DoorOpen, x: 70, y: 84 },
  { key: "name", label: "You", Icon: Tag, x: 285, y: 52 },
  { key: "tutor", label: "Your tutor", Icon: Mic, x: 500, y: 80 },
  { key: "placement", label: "Your level", Icon: Footprints, x: 715, y: 50 },
  { key: "arrival", label: "Ready", Icon: Flag, x: 930, y: 72 },
];

// A soft winding path through the five stops (each segment's handles are level, so it eases in and out of a stop).
const PATH =
  "M70 84 C 160 84, 195 52, 285 52 S 410 80, 500 80 S 625 50, 715 50 S 840 72, 930 72";

/**
 * The trail across the top of onboarding: a dashed paper path, a stop for each step (done ones ticked, the current
 * one lit in lime), and a lime pin that walks to the current stop. Drawn, not rendered, so it stays crisp at every
 * width; on a phone the labels drop and it reads as a progress line.
 */
export function TrailMap({ current }: { current: number }) {
  const reduce = useReducedMotion();
  const stop = TRAIL_STOPS[current] ?? TRAIL_STOPS[0];
  return (
    <svg
      viewBox="0 0 1000 142"
      className="block h-auto w-full max-w-[880px]"
      role="img"
      aria-label={`Step ${current + 1} of ${TRAIL_STOPS.length}: ${stop.label}`}
    >
      {/* The path: a wide paper band with an ink-dashed centre line. */}
      <path d={PATH} fill="none" stroke={C.softSurface} strokeWidth={26} strokeLinecap="round" />
      <path d={PATH} fill="none" stroke={`${C.ink}55`} strokeWidth={2} strokeDasharray="2 9" strokeLinecap="round" />
      {/* Walked so far: the path in lime, drawn up to the current stop. */}
      <motion.path
        d={PATH}
        fill="none"
        stroke={C.accent}
        strokeWidth={6}
        strokeLinecap="round"
        initial={false}
        animate={{ pathLength: current / (TRAIL_STOPS.length - 1) }}
        transition={{ duration: reduce ? 0 : 0.9, ease: [0.22, 1, 0.36, 1] }}
      />

      {TRAIL_STOPS.map((s, i) => {
        const done = i < current;
        const here = i === current;
        const Icon = done ? Check : s.Icon;
        return (
          <g key={s.key} transform={`translate(${s.x} ${s.y})`}>
            {here && (
              <circle r={30} fill={`${C.accent}40`}>
                {!reduce && <animate attributeName="r" values="26;32;26" dur="2.4s" repeatCount="indefinite" />}
              </circle>
            )}
            <circle r={21} fill={done ? C.softSurface : "#fff"} stroke={here ? C.accentDeep : done ? C.tutorSoft : C.border} strokeWidth={here ? 3 : 2} />
            <Icon x={-10} y={-10} width={20} height={20} color={here || done ? C.ink : C.textMuted} strokeWidth={2.2} aria-hidden />
            <text
              y={47}
              textAnchor="middle"
              className="hidden sm:block"
              style={{ fontFamily: "var(--font-display)", fontSize: 15, fontWeight: 700, fill: here ? C.ink : C.textMuted }}
            >
              {s.label}
            </text>
          </g>
        );
      })}

      {/* The pin: a lime drop standing over the current stop, hopping between stops. */}
      <motion.g
        initial={false}
        animate={{ x: stop.x, y: stop.y - 34 }}
        transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 140, damping: 16 }}
      >
        <path d="M0 14 C -9 3, -11 -3, -11 -8 A 11 11 0 0 1 11 -8 C 11 -3, 9 3, 0 14 Z" fill={C.accent} stroke={C.ink} strokeWidth={1.6} />
        <circle cy={-8} r={4} fill={C.ink} />
      </motion.g>
    </svg>
  );
}

