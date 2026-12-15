// The white paper page: brings the markup from content-white-paper.js whitePaperHtml() to life. Browser only.
// runWhitePaper() resolves to a cleanup for when the page unmounts.
//   reveal: the cards and rows fade up as they come into view
//   in-page links (Read the summary, the three ideas): glide to their section instead of jumping
import { initScroll, revealOnScroll, reduced, htmlState, killScroll } from './scroll.js';
import { registerStepper, sectionStops, topOf } from './stepper.js';

export async function runWhitePaper() {
  const life = { dead: false, undo: [htmlState()] };
  const cleanup = () => { life.dead = true; life.undo.reverse().forEach((f) => f()); killScroll(); };
  const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
  const on = (el, type, f) => { el.addEventListener(type, f); life.undo.push(() => el.removeEventListener(type, f)); };
  const tail = document.getElementById('tail');

  const { ScrollTrigger, lenis, destroy } = initScroll();
  life.undo.push(destroy);
  revealOnScroll(tail);

  /** Glide to an element on the page, below the nav (its scroll-margin-top), and leave its #id in the address. */
  const glide = (target, id = target.id) => {
    const offset = -(parseFloat(getComputedStyle(target).scrollMarginTop) || 100);
    if (lenis) lenis.scrollTo(target, { offset });
    else target.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' });
    history.replaceState(null, '', `#${id}`);
  };
  $$('.zv-site main a[href^="#"]').forEach((a) => on(a, 'click', (ev) => {
    const id = a.getAttribute('href').slice(1);
    const target = id && document.getElementById(id);
    if (!target) return;
    ev.preventDefault();
    glide(target, id);
  }));

  // ↓ / the down button: the hero, then each section below it
  life.undo.push(registerStepper({ lenis, stops: () => [topOf($('.wp-hero')), ...sectionStops(tail)] }));

  // arriving at /white-paper#some-section lands on it once the layout has settled
  const hash = decodeURIComponent(location.hash.slice(1));
  const start = hash && document.getElementById(hash);

  if (life.dead) return cleanup;
  ScrollTrigger.refresh();
  if (start) requestAnimationFrame(() => { if (!life.dead) glide(start, hash); });
  return cleanup;
}
