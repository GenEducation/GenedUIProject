// Phones: fit a 3D device pose into the room a beat's copy leaves it. The phone poses were set by hand for one screen
// shape, and the copy under the device is pinned to the foot of the screen, so on another phone the device either
// sat on the copy or floated far above it with a band of empty paper between. This places the device just above the
// copy (gap px), as large as the room and the width allow, measured on the real canvas and the real copy.

/**
 * Mutates pose (dist, shiftY) so the device sits in the band [top, bottom] (CSS px, relative to the canvas), its foot
 * gap px above bottom, its width at most maxW of the canvas (the box is the model's, a little wider than its
 * silhouette).
 * lift: the copy under the device (elements). When the width, not the room, limits the device, the paper left over
 * above it is shared out: device and copy rise together by half of it, so the pair sits mid-screen instead of the
 * device hanging under a band of empty paper. The copy, pinned to the foot of the stage, rises by its bottom offset.
 * Returns an undo for that.
 */
export function fitAbove(stage, pose, { top, bottom, gap = 18, maxW = .88, maxH = Infinity, lift = [] } = {}) {
  const none = () => {};
  if (!(bottom > top)) return none;
  const b0 = stage.bounds(pose);
  const bw = b0.right - b0.left, bh = b0.bottom - b0.top;
  if (!(bw > 0 && bh > 0)) return none;
  const room = Math.max(40, Math.min(maxH, bottom - top - gap * 2));
  // the device's size goes as 1 / dist (near enough at these distances)
  const k = Math.min((maxW * b0.w) / bw, room / bh);
  pose.dist = pose.dist / k;
  // shiftY moves the picture by shiftY × canvas height (negative: up); set it so the foot lands on its line
  const b1 = stage.bounds(pose);
  pose.shiftY += (bottom - gap - b1.bottom) / b1.h;
  const spare = (b1.top + (bottom - gap - b1.bottom)) - (top + gap);
  if (!lift.length || spare < 24) return none;
  const up = Math.round(spare / 2);
  pose.shiftY -= up / b1.h;
  // the copy is pinned by its bottom offset: raise that (GSAP owns transform, and clears translate when it tweens)
  const was = lift.map((el) => el.style.bottom);
  lift.forEach((el) => { el.style.bottom = `${parseFloat(getComputedStyle(el).bottom) + up}px`; });
  return () => lift.forEach((el, i) => { el.style.bottom = was[i]; });
}

/** The top of el's box, relative to the canvas (both are laid out even while el is hidden). */
export const topIn = (canvas, el) => el.getBoundingClientRect().top - canvas.getBoundingClientRect().top;
/** The bottom of el's box, relative to the canvas. */
export const bottomIn = (canvas, el) => el.getBoundingClientRect().bottom - canvas.getBoundingClientRect().top;
