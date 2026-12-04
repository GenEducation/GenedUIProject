/**
 * Frames laid out in a grid of `cols` columns (left to right, then top to bottom; empty cells at the end), as
 * scripts/repack-sprite.py writes them. Grids, not strips, so no image passes 4096 px a side: phones' GPUs cap
 * one image at 4096-8192 px and fall back to slow paths beyond it (scripts/check-render-budget.mjs).
 */
export interface SpriteGrid {
  frames: number;
  /** Columns in the image; omitted for a single strip (every frame side by side). */
  cols?: number;
}

const colsOf = (s: SpriteGrid) => Math.max(1, Math.min(s.frames, s.cols ?? s.frames));
const rowsOf = (s: SpriteGrid) => Math.ceil(s.frames / colsOf(s));

/** The `background-size` that makes one cell fill the box. */
export function spriteSize(s: SpriteGrid): string {
  return `${colsOf(s) * 100}% ${rowsOf(s) * 100}%`;
}

/** The `background-position` that shows frame `f` (0-based). */
export function spritePosition(s: SpriteGrid, f: number): string {
  const cols = colsOf(s);
  const rows = rowsOf(s);
  const col = f % cols;
  const row = Math.floor(f / cols);
  return `${cols > 1 ? (col / (cols - 1)) * 100 : 0}% ${rows > 1 ? (row / (rows - 1)) * 100 : 0}%`;
}

/**
 * Keyframes that step through every frame once, each held for an equal share of the run, the last held at the end:
 * the grid version of `steps(frames, jump-none)` over a strip. Play with linear easing.
 */
export function spriteKeyframes(s: SpriteGrid): Keyframe[] {
  const n = s.frames;
  // Frame f owns [f/n, (f+1)/n): its keyframe sits at the start of that share and holds (step-end) until the next.
  const frames: Keyframe[] = Array.from({ length: n }, (_, f) => ({
    offset: f / n,
    backgroundPosition: spritePosition(s, f),
    easing: "step-end",
  }));
  frames.push({ offset: 1, backgroundPosition: spritePosition(s, n - 1) });
  return frames;
}
