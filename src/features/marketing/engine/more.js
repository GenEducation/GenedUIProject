// Read more: long copy folded behind a round "+" under its heading (phones; wider screens show the copy as it is).
// Its own small module so PageRunner can wire the taps the moment the page hydrates, before the heavy page engine
// (three.js, frame sequences, GSAP) has loaded: a tap that lands early still opens its text.

/** How far above the bottom of the screen an opened answer must end, clear of the floating "next" button. */
const CLEAR_BOTTOM = 88;

/**
 * One delegated listener for every .more-btn under root. Opening rotates the "+" into a "×" and unfolds the paragraph;
 * a flip-twin (the same beat drawn twice over the device, flipTextOverDevice) opens with it, and inside a
 * [data-more-group] only one answer is open at a time. On phones an answer that would unfold below the screen is
 * brought into view. Returns the undo.
 */
export function initMore(root = document) {
  const setOpen = (m, open) => { m.classList.toggle('open', open); m.querySelector('.more-btn')?.setAttribute('aria-expanded', String(open)); };
  const onClick = (e) => {
    const btn = e.target instanceof Element ? e.target.closest('.more-btn') : null;
    if (!btn) return;
    const box = btn.closest('.more');
    if (!box) return;
    const open = btn.getAttribute('aria-expanded') !== 'true';
    // a flip-twin carries the same data-b: open the matching box in every copy of the beat
    const beat = btn.closest('[data-b]');
    let twins = [box];
    if (beat) {
      const k = [...beat.querySelectorAll('.more')].indexOf(box);
      twins = [...document.querySelectorAll(`[data-b="${beat.dataset.b}"]`)].map((b) => b.querySelectorAll('.more')[k]).filter(Boolean);
      if (!twins.includes(box)) twins.push(box);
    }
    twins.forEach((m) => setOpen(m, open));
    const grp = btn.closest('[data-more-group]');
    if (open && grp) grp.querySelectorAll('.more.open').forEach((m) => { if (!twins.includes(m)) setOpen(m, false); });
    if (open) reveal(box);
  };
  root.addEventListener('click', onClick);
  return () => root.removeEventListener('click', onClick);
}

/** After the unfold (.55s), scroll just enough that the opened text ends above the "next" button. Normal flow only. */
function reveal(box) {
  const body = box.querySelector('.more-body');
  if (!body || !document.documentElement.classList.contains('flow')) return;
  setTimeout(() => {
    if (!box.classList.contains('open')) return;
    const r = body.getBoundingClientRect();
    const over = r.bottom - (innerHeight - CLEAR_BOTTOM);
    if (over > 0) {
      const smooth = !matchMedia('(prefers-reduced-motion: reduce)').matches;
      // never push the button itself off the top: scroll at most until it reaches the nav
      const btnTop = box.getBoundingClientRect().top - 80;
      window.scrollBy({ top: Math.min(over, Math.max(0, btnTop)), behavior: smooth ? 'smooth' : 'auto' });
    }
  }, 560);
}
