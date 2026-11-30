"use client";

import { motion, useReducedMotion } from "framer-motion";
import { Check, Lock } from "lucide-react";
import { STUDENT_COLORS as C } from "@/features/student/theme/colors";
import { LEVEL_ART } from "../art";
import { TRAIL_STOPS } from "./TrailMap";

/** Where each level sits on the map, in % of the panel: Welcome at the foot, the summit at the top. */
const SPOTS: [number, number][] = [
  [30, 86],
  [68, 67],
  [31, 48],
  [68, 29],
  [42, 10],
];

/** A smooth climbing path through the spots (vertical handles, so it swings between them like a game map). */
function pathThrough(points: [number, number][]) {
  return points
    .map(([x, y], i) => {
      if (i === 0) return `M${x} ${y}`;
      const [px, py] = points[i - 1];
      const my = (py + y) / 2;
      return `C${px} ${my} ${x} ${my} ${x} ${y}`;
    })
    .join(" ");
}

/**
 * The journey panel as a game level map: five little islands climbing from the gate at the foot to the summit at the
 * top, joined by a dotted trail. Levels done get a lime tick and the trail behind them turns lime; the current level
 * glows, bobs and carries a "You're here" flag; the ones ahead wait, faded, with a lock.
 */
export function LevelMap({ current }: { current: number }) {
  const reduce = useReducedMotion();
  const walked = SPOTS.slice(0, current + 1);
  return (
    <div className="relative h-full w-full" role="list" aria-label={`Level ${current + 1} of ${TRAIL_STOPS.length}`}>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full" aria-hidden>
        <path d={pathThrough(SPOTS)} fill="none" stroke="#fff" strokeWidth={14} strokeLinecap="round" vectorEffect="non-scaling-stroke" opacity={0.85} />
        <path d={pathThrough(SPOTS)} fill="none" stroke={`${C.ink}50`} strokeWidth={2.5} strokeDasharray="1 9" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
        {walked.length > 1 && (
          <motion.path
            key={current}
            d={pathThrough(walked)}
            fill="none"
            stroke={C.accent}
            strokeWidth={6}
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
            // Faded in, not drawn on: pathLength's dash trick doesn't survive a non-scaling stroke on a stretched viewBox.
            initial={reduce ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.6, ease: "easeOut" }}
          />
        )}
      </svg>

      {TRAIL_STOPS.map((s, i) => {
        const [x, y] = SPOTS[i];
        const done = i < current;
        const here = i === current;
        const ahead = i > current;
        return (
          <div
            key={s.key}
            role="listitem"
            aria-current={here ? "step" : undefined}
            aria-label={`Level ${i + 1}: ${s.label}${done ? ", done" : here ? ", you're here" : ""}`}
            className="absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center"
            style={{ left: `${x}%`, top: `${y}%` }}
          >
            {here && (
              <motion.div
                className="absolute -top-9 z-[2] whitespace-nowrap rounded-full px-3 py-1 text-[12px] font-extrabold"
                style={{ background: C.ink, color: "#fff", boxShadow: "0 6px 16px -8px rgb(29 99 21 / 0.8)" }}
                initial={reduce ? false : { y: 6, opacity: 0 }}
                animate={reduce ? { opacity: 1 } : { y: [0, -4, 0], opacity: 1 }}
                transition={reduce ? undefined : { y: { duration: 2.2, repeat: Infinity, ease: "easeInOut" }, opacity: { duration: 0.3 } }}
              >
                You&apos;re here
                <span aria-hidden className="absolute left-1/2 top-full -ml-1.5 h-0 w-0 border-x-[6px] border-t-[6px] border-x-transparent" style={{ borderTopColor: C.ink }} />
              </motion.div>
            )}

            <div className="relative" style={{ width: "clamp(92px, 9vw, 128px)", aspectRatio: "1 / 1" }}>
              {here && (
                <motion.span
                  aria-hidden
                  className="absolute inset-[6%] rounded-full"
                  style={{ background: `radial-gradient(circle, ${C.accent}88 0%, ${C.accent}00 70%)` }}
                  animate={reduce ? undefined : { scale: [0.92, 1.08, 0.92] }}
                  transition={{ duration: 2.4, repeat: Infinity, ease: "easeInOut" }}
                />
              )}
              {/* eslint-disable-next-line @next/next/no-img-element -- fixed-size WebP stills, served as they are */}
              <img
                src={LEVEL_ART[s.key as keyof typeof LEVEL_ART]}
                alt=""
                draggable={false}
                className={`relative h-full w-full object-contain transition-[filter,opacity] duration-500 ${here && !reduce ? "level-bob" : ""}`}
                style={ahead ? { filter: "grayscale(0.85) brightness(1.08)", opacity: 0.55 } : undefined}
              />
              {(done || ahead) && (
                <span
                  aria-hidden
                  className="absolute right-[6%] top-[6%] flex h-6 w-6 items-center justify-center rounded-full ring-2 ring-white"
                  style={done ? { background: C.accent, color: C.ink } : { background: "#fff", color: C.textMuted, boxShadow: `0 0 0 1px ${C.border}` }}
                >
                  {done ? <Check size={14} strokeWidth={3.2} /> : <Lock size={11} strokeWidth={2.6} />}
                </span>
              )}
            </div>

            <span
              className="-mt-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[12.5px] font-extrabold"
              style={{
                fontFamily: "var(--font-display)",
                background: here ? C.accent : done ? "#fff" : "rgb(255 255 255 / 0.6)",
                color: ahead ? C.textMuted : C.ink,
                boxShadow: here ? "none" : `0 0 0 1px ${C.border}`,
              }}
            >
              {i + 1} · {s.label}
            </span>
          </div>
        );
      })}
    </div>
  );
}
