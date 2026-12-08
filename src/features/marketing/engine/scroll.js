// Ported from render_handoff_v72/prototypes/home/shared/scroll.js (Zoovi website, round 1). Runs in the browser only
// (the marketing pages import it dynamically); design tokens are read from the .zv-site wrapper.
// Shared scroll setup: Lenis smooth scroll driving GSAP ScrollTrigger.
// With prefers-reduced-motion there is no Lenis, no pinning and no scrub; pages read html.rm and lay out statically.
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';

// ?rm in the URL forces the reduced-motion layout, for review.
export const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches || new URLSearchParams(location.search).has('rm');
// Live bindings: crossing the phone breakpoint updates them, and PageRunner restarts the page engine so it rebuilds
// with the other layout.
const phoneQuery = matchMedia('(max-width: 700px)');
export let mobile = phoneQuery.matches;
/**
 * Phones (and phones held sideways: short, touch-only screens) keep the scroll stories, with renders sized for the
 * small screen; html.flow carries the phone-only styles (styles/mobile.css). Keep in step with the query in
 * components/PageRunner.tsx, which restarts the engine when it flips.
 */
export const FLOW_QUERY = '(max-width: 700px), (max-height: 500px) and (pointer: coarse)';
const flowQuery = matchMedia(FLOW_QUERY);
export let flow = flowQuery.matches;
/** Static stories: reduced motion only (phones keep the animations). */
export const still = () => reduced;
/** Pick a value per breakpoint. */
export const bp = (desktop, phone) => (mobile ? phone : desktop);

gsap.registerPlugin(ScrollTrigger);
/** ?pillars=speech: the approach section uses comic speech bubbles from the device instead of the orbit ring. */
const wantsSpeech = new URLSearchParams(location.search).get('pillars') === 'speech';
export let speechMode = wantsSpeech && !mobile;
/**
 * Re-read the layout. Engines call this first when they start: PageRunner restarts an engine from its own listener for
 * the breakpoint, which can run before any listener here would, so a listener alone could hand the engine the old layout.
 */
export function readLayout() {
  mobile = phoneQuery.matches;
  flow = flowQuery.matches;
  speechMode = wantsSpeech && !mobile;
}
/**
 * The html-level state classes the styles read (html.rm, html.flow, html.speech-mode). Pages call this on mount and the
 * returned undo on unmount.
 */
export function htmlState() {
  readLayout();
  const html = document.documentElement;
  html.classList.toggle('rm', still());
  html.classList.toggle('flow', flow);
  html.classList.toggle('speech-mode', speechMode);
  return () => html.classList.remove('rm', 'flow', 'speech-mode');
}

/** Pause the tablet screens' looping CSS animations while they're off screen (they run forever otherwise). */
function pauseOffscreenLoops() {
  if (typeof IntersectionObserver !== 'function') return () => {};
  const io = new IntersectionObserver((es) => es.forEach((e) => e.target.toggleAttribute('data-off', !e.isIntersecting)), { rootMargin: '100px' });
  document.querySelectorAll('.zv-site .tab-screen').forEach((el) => { el.setAttribute('data-off', ''); io.observe(el); });
  return () => io.disconnect();
}

export function initScroll() {
  const unpause = pauseOffscreenLoops();
  if (still()) return { gsap, ScrollTrigger, lenis: null, destroy: () => { unpause(); killScroll(); } };
  // lerp .14: a touch snappier than Lenis' default; the stories follow this position directly (scrub: true), so there is
  // one smoothing, not two, and the animations turn the moment the scroll does
  const lenis = new Lenis({ lerp: 0.14, smoothWheel: true });
  lenis.on('scroll', ScrollTrigger.update);
  const raf = (t) => lenis.raf(t * 1000);
  gsap.ticker.add(raf);
  gsap.ticker.lagSmoothing(0);
  // A reload mid-page should land on the right beat.
  const refresh = () => ScrollTrigger.refresh();
  addEventListener('load', refresh);
  const destroy = () => { unpause(); removeEventListener('load', refresh); gsap.ticker.remove(raf); gsap.ticker.lagSmoothing(500, 33); lenis.destroy(); killScroll(); };
  return { gsap, ScrollTrigger, lenis, destroy };
}

/** Kill every ScrollTrigger and tween a page made, so the next page (or the app) starts clean. */
export function killScroll() {
  ScrollTrigger.getAll().forEach((t) => t.kill());
  ScrollTrigger.clearScrollMemory?.();
  gsap.globalTimeline.getChildren(true, true, true).forEach((t) => t.kill());
}

/** Scrub the FAQ's growing question (--p 0..1) as its section scrolls in. */
export function growOnScroll(root = document) {
  const el = root.querySelector('.grow');
  if (!el || reduced) return;
  // plays on a clock once the heading is well in view (not tied to scroll speed), once: scrolling back above it leaves
  // it grown rather than resetting it to replay
  const p = { v: 0 };
  const draw = () => gsap.to(p, { v: 1, duration: 2.6, ease: 'power1.inOut', overwrite: true, onUpdate: () => el.style.setProperty('--p', p.v.toFixed(3)) });
  ScrollTrigger.create({ trigger: el, start: 'top 75%', once: true, onEnter: draw });
}

/** Educators: the point nearest the middle of the screen is active and its iPad screen shows; points are also clickable. */
export function eduSteps(root = document) {
  const items = [...root.querySelectorAll('.edu-points li')];
  const panels = [...root.querySelectorAll('.tc-panel')];
  if (!items.length) return;
  const set = (i) => {
    items.forEach((li, k) => { li.classList.toggle('on', k === i); li.querySelector('button').setAttribute('aria-pressed', k === i); });
    panels.forEach((p, k) => p.classList.toggle('on', k === i));
    // the sidebar follows the panel: teacher or partner portal, and which nav item is lit
    const sides = root.querySelector('.tc-sides');
    if (sides && panels[i]) { sides.dataset.portal = panels[i].dataset.portal; sides.dataset.nav = panels[i].dataset.nav; }
  };
  items.forEach((li, i) => li.querySelector('button').addEventListener('click', () => set(i)));
  if (reduced) return;
  items.forEach((li, i) => ScrollTrigger.create({ trigger: li, start: () => (flow ? 'top 66%' : mobile ? 'top 78%' : 'top 60%'), end: () => (flow ? 'bottom 66%' : mobile ? 'bottom 78%' : 'bottom 60%'), onToggle: (st) => st.isActive && set(i) }));
}

/**
 * A list of steps where one is active: the one crossing a line on screen (default 55% down), or the one clicked.
 * items: <li> elements each holding a <button>; onSet(i) runs when the active step changes.
 */
export function activeSteps(items, onSet, { line = '55%' } = {}) {
  let cur = -1;
  const set = (i) => {
    if (i === cur) return; cur = i;
    items.forEach((li, k) => { li.classList.toggle('on', k === i); li.querySelector('button')?.setAttribute('aria-pressed', k === i); });
    onSet?.(i);
  };
  items.forEach((li, i) => li.querySelector('button')?.addEventListener('click', () => set(i)));
  set(0);
  if (!reduced) items.forEach((li, i) => ScrollTrigger.create({ trigger: li, start: `top ${line}`, end: `bottom ${line}`, onToggle: (st) => st.isActive && set(i) }));
  return set;
}

/** Elements marked [data-reveal] fade up once as they come into view (staggered by --i). Nothing moves with reduced motion. */
export function revealOnScroll(root = document) {
  if (reduced) return;
  const els = [...root.querySelectorAll('[data-reveal]')];
  gsap.set(els, { autoAlpha: 0, y: 28 });
  ScrollTrigger.batch(els, {
    start: 'top 88%', once: true,
    onEnter: (batch) => gsap.to(batch, { autoAlpha: 1, y: 0, duration: .8, ease: 'power2.out', stagger: .08, overwrite: true }),
  });
}

/**
 * A pinned, scrubbed section that stops only on its beats (`stops`: times on the timeline the trigger `st` scrubs, which
 * runs from `from` to `to`). Between two beats the screen is mid-change (a line half typed, the device mid-turn), so when
 * a scroll comes to rest inside the section anywhere but on a stop, it is carried on to the next stop in the direction
 * it was going: one swipe moves the story on one whole beat, and the beat plays through during the glide. Include the
 * section's two ends as stops so the visitor can scroll on out of it. Done through Lenis (which owns the scroll
 * position), not ScrollTrigger's snap, which Lenis overrides. Returns the undo.
 */
export function snapToStops(st, lenis, stops, { from = 0, to }) {
  if (!lenis || !st) return () => {};
  const span = to - from;
  const yAt = (t) => st.start + (st.end - st.start) * ((t - from) / span);
  let settled = scrollY, timer = 0, release = 0, snapping = false;
  const settle = () => {
    const y = scrollY;
    if (y <= st.start + 2 || y >= st.end - 2) { settled = y; return; }
    const t = from + (y - st.start) / (st.end - st.start) * span;
    if (stops.some((s) => Math.abs(s - t) < .05)) { settled = y; return; }
    const down = y >= settled;
    const next = down ? stops.find((s) => s > t) : [...stops].reverse().find((s) => s < t);
    if (next === undefined) { settled = y; return; }
    const done = () => { snapping = false; clearTimeout(release); settled = scrollY; };
    snapping = true;
    // if the visitor takes over mid-glide, Lenis drops this scroll without calling onComplete
    release = setTimeout(done, 1400);
    lenis.scrollTo(yAt(next), { duration: .9, easing: (x) => 1 - (1 - x) ** 3, onComplete: done });
  };
  // wait for the scroll to really rest (trackpad or touch momentum pauses briefly), and give way the moment the visitor
  // scrolls again, either way: a glide in progress never holds their input back
  const onScroll = () => { if (snapping) return; clearTimeout(timer); timer = setTimeout(settle, 300); };
  const takeOver = () => {
    clearTimeout(timer);
    if (!snapping) return;
    snapping = false; clearTimeout(release); settled = scrollY;   // Lenis itself drops the glide for the new input
  };
  lenis.on('scroll', onScroll);
  addEventListener('wheel', takeOver, { passive: true });
  addEventListener('touchstart', takeOver, { passive: true });
  return () => {
    lenis.off?.('scroll', onScroll); clearTimeout(timer); clearTimeout(release);
    removeEventListener('wheel', takeOver); removeEventListener('touchstart', takeOver);
  };
}

export { gsap, ScrollTrigger };
