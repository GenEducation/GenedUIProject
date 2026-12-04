"use client";

import { useEffect, useRef, useState } from "react";
import type { AuthScene } from "../authArt";
import { spriteKeyframes, spritePosition, spriteSize } from "@/components/shared/spriteGrid";

/** A beat before the move, so the page has settled first. */
const DELAY_MS = 150;

/**
 * An auth page's scene (authArt.ts), playing its move once.
 *
 * Unlike MomentArt's sprite, which stays empty until its strip has decoded, a scene sits on the headline and must
 * never leave a gap: the first frame (a small still) is in the HTML and shows at once, the strip plays from that same
 * frame when it is ready (no jump), and holds its last frame. Under reduced motion, or if the strip fails, the
 * finished scene shows instead. Decorative: hidden from assistive tech.
 */
export function SceneArt({ art }: { art: AuthScene }) {
  const ref = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<"start" | "playing" | "still">("start");

  useEffect(() => {
    let live = true;
    const settle = (next: "playing" | "still") => live && setState(next);
    const canPlay =
      typeof document.body.animate === "function" && !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!canPlay) {
      // The finished scene (not the first frame) is what someone who can't see the move should get.
      void Promise.resolve().then(() => settle("still"));
    } else {
      const img = new Image();
      img.src = art.sprite.src;
      img.decode().then(
        () => settle("playing"),
        () => settle("still"),
      );
    }
    return () => {
      live = false;
    };
  }, [art.sprite.src]);

  useEffect(() => {
    const el = ref.current;
    if (state !== "playing" || !el) return;
    const { frames, fps } = art.sprite;
    const anim = el.animate(spriteKeyframes(art.sprite), {
      duration: (frames / fps) * 1000,
      delay: DELAY_MS,
      fill: "both",
    });
    return () => anim.cancel();
  }, [state, art.sprite]);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none relative w-full select-none"
      style={{ aspectRatio: `${art.width} / ${art.height}` }}
    >
      {state === "playing" ? (
        <div
          ref={ref}
          className="absolute inset-0"
          style={{
            backgroundImage: `url(${art.sprite.src})`,
            backgroundSize: spriteSize(art.sprite),
            backgroundPosition: spritePosition(art.sprite, art.sprite.frames - 1),
            backgroundRepeat: "no-repeat",
          }}
        />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element -- small fixed-size WebP, served as is
        <img
          src={state === "start" ? art.start : art.src}
          alt=""
          width={art.width}
          height={art.height}
          draggable={false}
          className="absolute inset-0 h-full w-full"
        />
      )}
    </div>
  );
}
