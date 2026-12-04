/**
 * The sign-in, password and invite pages' scenes (scripts/render-auth-scenes.py, into public/auth). Wide paper-and-ink
 * scenes made to sit directly above the headline: each reads left to right, a lead-in from the left edge (where the
 * text starts) arriving at one idea on the right (next to the form), and stands on the page itself, its soft
 * ink-green shadow composited onto the paper rather than on a tile. Each plays its move once (a sprite of 20 frames,
 * SceneArt), starting from its first frame (shown at once, while the strip loads) and resting on its last.
 *
 *   login      stepping stones up to a gate; it swings open, its lime sign swaying
 *   invite     stepping stones up to an open envelope; the lime invitation rises out of it
 *   educator   posts rising left to right like classes; a lime marble hops up onto them
 *   forgot     a winding path in from the left; the lime pin drops onto where you left off
 *   reset      a cable in from the left; the plug pushes home and a lime glow pops at the join
 *   paused     stepping stones up to the jigsaw; its last lime piece drops into place
 */
const BASE = "/auth";
/** Bumped on every re-render: the files keep their names, so this is what makes browsers fetch the new ones. */
const V = "?v=3";

export interface AuthScene {
  /** The last frame: the scene at rest (reduced motion, or the strip failed). */
  src: string;
  /** The first frame: in the HTML, shown at once while the strip loads. */
  start: string;
  width: number;
  height: number;
  /** The move: `frames` frames in a grid `cols` wide (≤ 4096 px, scripts/repack-sprite.py), stepped through once at `fps`. */
  sprite: { src: string; frames: number; cols: number; fps: number };
}

const scene = (name: string): AuthScene => ({
  src: `${BASE}/${name}.webp${V}`,
  start: `${BASE}/${name}-start.webp${V}`,
  width: 800,
  height: 360,
  sprite: { src: `${BASE}/${name}-sprite.webp${V}`, frames: 20, cols: 5, fps: 24 },
});

export const LOGIN_SCENE = scene("login");
export const INVITE_SCENE = scene("invite");
export const EDUCATOR_SCENE = scene("educator");
export const FORGOT_SCENE = scene("forgot");
export const RESET_SCENE = scene("reset");
export const PAUSED_SCENE = scene("paused");
