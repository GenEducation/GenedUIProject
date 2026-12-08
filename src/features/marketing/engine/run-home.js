// Home (take B, "One Question"): the script of render_handoff_v72/prototypes/home/index.html, run on the markup that
// pages.js homeHtml() rendered. Browser only. runHome() resolves to a cleanup for when the page unmounts.
import { content as C } from './content.js';
import { createStage, flipTextOverDevice, shellAt, tokenRoot } from './deskbot.js';
import { initScroll, eduSteps, snapToStops, speechMode, still, mobile, bp, htmlState, killScroll } from './scroll.js';
import { fitAbove, topIn } from './phone-fit.js';
import { notifyStepper, registerStepper, sectionStops, timelineStops } from './stepper.js';

export async function runHome() {
  const life = { dead: false, undo: [htmlState()] };
  const cleanup = () => { life.dead = true; life.undo.reverse().forEach((f) => f()); killScroll(); };
  const nav = document.querySelector('.nav');
  // the intro is decided before the page is painted (components/HomeIntro.tsx): "skip" starts straight on the hero
  const skipIntro = document.querySelector('.zv-site')?.dataset.intro === 'skip';
  if (!still() && !skipIntro) nav?.classList.add('hidden'); // arrives with the hero, after the loader
  life.undo.push(() => nav?.classList.remove('hidden'));

  const tail = document.getElementById('tail');
  eduSteps(tail);

  const P = {
    open:     bp({ rotY: 0, rotX: .47, dist: 2.4, shiftX: 0, shiftY: 0 },   { rotY: 0, rotX: .47, dist: 4.6, shiftX: 0, shiftY: 0 }),
    hero:     bp({ rotY: -.6, rotX: .04, dist: 3.4, shiftX: .2, shiftY: 0 }, { rotY: -.6, rotX: .04, dist: 5.8, shiftX: 0, shiftY: -.3 }),
    face:     bp({ rotY: 0, rotX: .47, dist: 2.3, shiftX: .2, shiftY: 0 },   { rotY: 0, rotX: .47, dist: 5.0, shiftX: 0, shiftY: -.25 }),
    ways:     bp({ rotY: -.5, rotX: .05, dist: 4.9, shiftX: -.2, shiftY: -.03 }, { rotY: -.5, rotX: .05, dist: 9, shiftX: -.22, shiftY: -.28 }),
    approach: bp({ rotY: .45, rotX: .05, dist: 3.6, shiftX: .2, shiftY: 0 }, { rotY: .45, rotX: .05, dist: 6.4, shiftX: 0, shiftY: -.3 }),
    pillars:  bp({ rotY: .25, rotX: .12, dist: 7.0, shiftX: 0, shiftY: 0 }, { rotY: .25, rotX: .2, dist: 10, shiftX: 0, shiftY: -.36 }),
    pillars2: { rotY: -.35 },
  };

  // narrower windows: the stage pulls the device back and out to its side itself (deskbot.js, fit), continuously
  // speech-bubble experiment: the device sits left of centre and a little closer, so the bubble has room
  if (speechMode) { Object.assign(P.pillars, { shiftX: -.16, dist: 5.2, rotY: (P.pillars.rotY || 0) - .25 }); Object.assign(P.pillars2, { rotY: (P.pillars.rotY || 0) + .15 }); }
  const canvas = document.getElementById('bot');
  // without the intro the device first appears already in its hero pose
  const stage = await createStage(canvas, { pose: skipIntro ? { ...P.hero } : { ...P.open } });
  life.undo.push(() => stage.dispose());
  if (life.dead) { stage.dispose(); return cleanup; }
  await document.fonts.ready;
  if (life.dead) return cleanup;
  const $ = (s) => document.querySelector(s);
  if (!still()) flipTextOverDevice(stage, '.beat.left');
  const $$ = (s) => [...document.querySelectorAll(s)];

  if (still()) {
    // static layout (reduced motion): every beat and section is laid out in turn, so step section by section
    life.undo.push(registerStepper({ stops: () => sectionStops(document.getElementById('main')) }));
    stage.pose.opacity = 1; Object.assign(stage.pose, P.hero, { shiftX: 0, shiftY: 0 });
    stage.setFace('happy');
    return cleanup;
  }

  // Phones: each pose sits just above the copy that goes with it, as large as the room allows (engine/phone-fit.js)
  if (mobile) {
    const navH = (nav?.offsetHeight || 60) + 6;
    const topOfAll = (sel) => Math.min(...$$(sel).map((el) => topIn(canvas, el)));
    // each beat's copy (and its white flip-twin over the bezel, which carries the same data-b) rises with its device
    const fitTo = (p, sel, opts = {}) => life.undo.push(fitAbove(stage, p, { top: navH, bottom: topOfAll(sel), lift: $$(sel), ...opts }));
    fitTo(P.hero, '[data-b=hero]');
    fitTo(P.face, '[data-b=does], .verb');
    fitTo(P.approach, '[data-b=approach]');
    const ring = $('.ring.pillars');
    // the pillar cards and the device above them rise together into the middle of the screen
    if (ring) life.undo.push(fitAbove(stage, P.pillars, { top: navH, bottom: topIn(canvas, ring), maxW: .46, lift: [ring] }));
    if (skipIntro) Object.assign(stage.pose, P.hero);
    // the two ways to learn are their own section after the story on phones (pages.js waysSection): its device
    // picture is the real device, drawn once from this stage in the lime shell, smiling
    const ways = $('.ways-m'), shot = $('.ways-m-shot');
    if (ways && shot) {
      if (!shot.firstChild) {
        const img = new Image();
        img.alt = ''; img.decoding = 'async';
        img.src = stage.snapshot({ rotY: -.5, rotX: .05, dist: 5.2, shiftX: 0, shiftY: 0, scale: 1, lift: 0 }, { color: shellAt([[0, 'lime']], 0) });
        shot.appendChild(img);
      }
      ways.hidden = false;
      life.undo.push(() => { ways.hidden = true; });
    }
  }

  // the loader always starts from the top of the page
  const restoration = history.scrollRestoration;
  history.scrollRestoration = 'manual';
  life.undo.push(() => { history.scrollRestoration = restoration; });
  scrollTo(0, 0);
  const { gsap, ScrollTrigger, lenis, destroy } = initScroll();
  life.undo.push(destroy);
  lenis?.stop();
  stage.pose.opacity = 0;

  // Geometry the tweens depend on; re-measured whenever ScrollTrigger refreshes (resize).
  let G;
  const measure = () => {
    const vw = innerWidth, vh = canvas.getBoundingClientRect().height;
    const scr = stage.measure(P.open).screen;
    // the i-dot in zoovi-logo.png: centre at (95.06%, 15.07%), 8.47% of the logo's width across
    const st = $('.stage').getBoundingClientRect(), il = $('.intro-logo').getBoundingClientRect();
    const d0 = { x: il.left - st.left + il.width * .9506, y: il.top - st.top + il.height * .1507, w: il.width * .0847 };
    G = { scr, vw, vh, d0 };
  };
  measure();
  ScrollTrigger.addEventListener('refreshInit', measure);
  life.undo.push(() => ScrollTrigger.removeEventListener('refreshInit', measure));

  // One timeline for the whole story. 0 → LOADED plays on a clock as the page loads (the logo's dot becomes the device and
  // the hero arrives); scrolling then scrubs LOADED → the end.
  const tl = gsap.timeline({ defaults: { ease: 'none' }, paused: true });
  life.undo.push(() => tl.kill());
  const LOADED = 2.0;
  const pose = (at, p, d = .6) => tl.to(stage.pose, { ...p, duration: d, ease: 'power1.inOut' }, at);
  const show = (sel, at, d = .3) => tl.fromTo(sel, { autoAlpha: 0, y: 24 }, { autoAlpha: 1, y: 0, duration: d, ease: 'power2.out' }, at);
  const hide = (sel, at, d = .3) => tl.to(sel, { autoAlpha: 0, y: -24, duration: d, ease: 'power2.in' }, at);
  const fade = (sel, at, to, d = .3) => tl.to(sel, { autoAlpha: to, duration: d }, at);
  // Phones: the two ways to learn are a section of their own after the story (pages.js waysSection), so the story skips
  // that beat: everything after it comes WAYS earlier.
  const WAYS = mobile ? -1.1 : 0;
  tl.set({}, {}, 14.5 + WAYS);

  // 0 – loader: the logo's dot lifts off, grows into the screen, and the bot appears around it; the letters step back
  const css = getComputedStyle(tokenRoot()), lime = css.getPropertyValue('--lime').trim(), cream = css.getPropertyValue('--face-screen').trim();
  // the logo's dot is a rounded square turned 45°: start as exactly that shape, then round it off into a circle as it grows
  const side0 = () => G.d0.w / 1.3;
  gsap.set('.intro-dot', { left: G.d0.x, top: G.d0.y, width: G.d0.w });
  gsap.set('.q', { left: G.d0.x, top: G.d0.y, width: side0(), borderRadius: '24%', backgroundColor: lime, opacity: 0 });
  tl.to('.intro-logo', { opacity: 0, scale: .94, duration: .45, ease: 'power1.in' }, .08);
  tl.to('.intro-dot', { opacity: 0, duration: .08 }, .1);
  tl.fromTo('.q', { opacity: 0 }, { opacity: 1, duration: .08, immediateRender: false }, .1);
  tl.fromTo('.q', { left: () => G.d0.x, top: () => G.d0.y, width: side0 },
    { left: () => G.scr.x, top: () => G.scr.y, width: () => G.scr.radius * 2, duration: .85, ease: 'power2.inOut' }, .12);
  tl.fromTo('.q', { borderRadius: '24%' }, { borderRadius: '50%', duration: .5, ease: 'power1.inOut', immediateRender: false }, .14);
  tl.fromTo('.q', { backgroundColor: lime }, { backgroundColor: cream, duration: .5, ease: 'power1.inOut', immediateRender: false }, .4);
  tl.to(stage.pose, { opacity: 1, duration: .3 }, .85);
  tl.to('.q', { opacity: 0, duration: .25 }, 1.05);
  pose(1.3, P.hero, .8);
  show('[data-b=hero]', 1.7);
  hide('[data-b=hero]', 2.6);

  // 2.9 – four verbs, each line typed in while the face shows the verb
  pose(2.7, P.face, .6);
  show('[data-b=does]', 3.0);
  hide('[data-b=does]', 3.6);
  C.does.beats.forEach((b, i) => {
    const at = 3.9 + i * .9;
    show(`[data-b=verb${i}]`, at, .2);
    const chars = $$(`[data-b=verb${i}] .typed span`);
    tl.to(chars, { opacity: 1, duration: .01, stagger: .45 / chars.length }, at + .12);
    hide(`[data-b=verb${i}]`, at + .7, .15);
  });
  show('[data-b=outro]', 7.5);
  hide('[data-b=outro]', 8.0);

  // 8.3 – the Parent Dashboard still opens from the device in the same place,
  // but its reveal runs on a clock (wired after ScrollTrigger is created)
  // rather than being scrubbed backward and forward with the page.
  const WINDOW_START = 8.3, WINDOW_END = 9.25;
  let windowTween = null;
  const windowClip = (full) => {
    const s = stage.measure(P.face).screen;
    return `circle(${full ? Math.hypot(G.vw, G.vh) : 0}px at ${s.x}px ${s.y}px)`;
  };
  const openWindow = (animate) => {
    windowTween?.kill();
    const window = $('.window'), parts = $$('.window > *');
    gsap.set(window, { autoAlpha: 1, clipPath: windowClip(animate ? false : true) });
    gsap.set(parts, { opacity: animate ? 0 : 1 });
    if (!animate) return;
    windowTween = gsap.timeline()
      .to(window, { clipPath: windowClip(true), duration: .8, ease: 'power2.in' })
      .to(parts, { opacity: 1, duration: .3, ease: 'power2.out' }, .5);
  };
  const closeWindow = (animate) => {
    windowTween?.kill();
    const window = $('.window');
    if (!animate) {
      gsap.set(window, { autoAlpha: 0, clipPath: windowClip(false) });
      return;
    }
    windowTween = gsap.timeline()
      .to(window, { clipPath: windowClip(false), duration: .45, ease: 'power2.inOut' })
      .set(window, { autoAlpha: 0 });
  };
  life.undo.push(() => windowTween?.kill());

  // 9.4 – one companion, two ways. The dashboard keeps roughly one viewport
  // of scroll space, rather than the old multi-page scrubbed reveal.
  if (!mobile) {
    pose(9.2, P.ways, .6);
    show('[data-b=ways]', 9.4);
    tl.fromTo('.twin', { autoAlpha: 0, scale: .7 }, { autoAlpha: 1, scale: 1, duration: .4, ease: 'power2.out', stagger: .1 }, 9.5);
    fade('.cap', 9.7, 1);
    fade('[data-b=ways], .twin, .cap', 10.4, 0);
  }

  // 10.5 – approach: title beside the bot, then the bot glides into the centre and the pillars orbit in around it
  pose(10.4 + WAYS, P.approach, .5);
  show('[data-b=approach]', 10.65 + WAYS);
  hide('[data-b=approach]', 11.25 + WAYS);
  pose(11.25 + WAYS, P.pillars, .8);
  pose(11.85 + WAYS, P.pillars2, 2.5);
  $$('.pillars li').forEach((li, i) => {
    const a = -60 + i * 60;
    tl.fromTo(li, { '--a': `${a - 60}deg`, '--r': .35, opacity: 0 }, { '--a': `${a}deg`, '--r': 1, opacity: 1, duration: .7, ease: 'power2.out' }, 11.4 + WAYS + i * .08);
  });
  fade('.pillars li', 14.25 + WAYS, 0, .25);
  // the ring is in place by 12.5; then each pillar gets an equal turn (0.28 units ≈ a quarter screen of scroll)
  const focus = (t) => (t < 12.5 + WAYS || t > 14.2 + WAYS ? -1 : Math.min(5, Math.floor((t - 12.5 - WAYS) / .28)));
  let lastFocus = -2;
  const setFocus = (k) => { if (k === lastFocus) return; lastFocus = k;
    document.querySelectorAll('.pillars li').forEach((li, j) => li.classList.toggle('on', j === k));
    document.querySelectorAll('.sb, .sb-steps i').forEach((el) => el.classList.toggle('on', +el.dataset.i === k));
  };

  const faces = [[0, 'idle'], [1.3, 'happy'], [3.0, 'surprised'], ...C.does.beats.map((b, i) => [3.9 + i * .9, b.screen]),
    [7.5, 'correct'], [8.3, 'happy'], ...(mobile ? [] : [[9.2, 'listening']]), [10.4 + WAYS, 'happy']];
  // the shell changes colour through the story (logo tokens), easing into each beat
  const SHELL = [[0, 'paper'], [1.3, 'lime'], [3.0, 'yellow'], [3.9, 'green'], [4.8, 'paper'], [5.7, 'lime'], [6.6, 'yellow'], [7.5, 'green'],
    [8.3, 'paper'], ...(mobile ? [] : [[9.2, 'lime']]), [10.4 + WAYS, 'yellow'], [11.25 + WAYS, 'green'], [12.7 + WAYS, 'paper'], [13.5 + WAYS, 'lime']];
  let shown = null;
  tl.eventCallback('onUpdate', () => {
    const t = tl.time();
    stage.bodyColor(shellAt(SHELL, t));
    let f = 'idle'; for (const [at, name] of faces) if (t >= at) f = name;
    if (speechMode && focus(t) >= 0) f = 'talk';
    if (shown !== f) { shown = f; stage.show(f); }
    setFocus(focus(t));
  });

  // ↓ / the down button: each beat of the story where it is fully on screen (story times), then the sections below.
  // Verbs: typed in by at + .57, leaving at at + .7. Pillars: each one's turn is 0.28 from 12.5.
  const STORY_STEPS = [LOADED, 3.35, ...C.does.beats.map((b, i) => 3.9 + i * .9 + .63), 7.85, 8.8, ...(mobile ? [] : [10.0]), 11.0 + WAYS,
    ...[0, 1, 2, 3, 4, 5].map((k) => 12.5 + WAYS + k * .28 + .14)];
  let storyST = null;
  life.undo.push(registerStepper({
    lenis,
    ready: () => !!storyST && !nav?.classList.contains('hidden'),
    stops: () => [...timelineStops(storyST, STORY_STEPS, { from: LOADED, to: tl.duration() }), ...sectionStops(tail)],
  }));

  // the loader: a short pause on the logo, then 0 → LOADED on a clock; the nav and scrolling arrive with the hero
  const loaded = () => {
    if (life.dead) return;
    nav?.classList.remove('hidden');
    lenis?.start();
    storyST = ScrollTrigger.create({ trigger: '#story', start: 'top top', end: 'bottom bottom', scrub: true, invalidateOnRefresh: true,
      animation: tl.tweenFromTo(LOADED, tl.duration(), { paused: true, ease: 'none', immediateRender: false }) });
    // Phones: a swipe moves the story on one whole beat, which plays through as it glides there, so a beat is never
    // left half shown (a line half typed, the device mid-turn) wherever a short swipe happens to stop
    if (mobile) life.undo.push(snapToStops(storyST, lenis, [LOADED, ...STORY_STEPS, tl.duration()], { from: LOADED, to: tl.duration() }));
    // Only the entry/exit thresholds come from scroll. The circular reveal
    // itself advances on time, so reversing the page never rewinds the 3D
    // transition or holds the user's upward scroll hostage.
    const scrollAt = (time) => storyST.start + (storyST.end - storyST.start) * ((time - LOADED) / (tl.duration() - LOADED));
    const windowST = ScrollTrigger.create({
      start: () => scrollAt(WINDOW_START),
      end: () => scrollAt(WINDOW_END),
      invalidateOnRefresh: true,
      onEnter: () => openWindow(true),
      onEnterBack: () => openWindow(false),
      onLeave: () => closeWindow(true),
      onLeaveBack: () => closeWindow(false),
    });
    life.undo.push(() => windowST.kill());
    notifyStepper();   // the story can be stepped through now (the down button shows)
  };
  if (skipIntro) {
    tl.time(LOADED);   // the logo has stepped back, the device is in place and the hero is up
    loaded();
    return cleanup;
  }
  tl.time(0);
  const loader = gsap.delayedCall(.45, () => tl.tweenFromTo(0, LOADED, { duration: 2.3, ease: 'none', onComplete: loaded }));
  life.undo.push(() => loader.kill());
  return cleanup;
}
