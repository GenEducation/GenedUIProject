// Copy for the white paper page: a summary of GenEd's "How AI Should Enter the Classroom" (State of AI in Education,
// issue 01) that leads to the full PDF. Every line is the paper's own ("Zoovi Whitepaper V2.pdf"), some shortened;
// "Al" is set as "AI" here only, not in the PDF. The PDF's contact address is info@zoovi.ai; the page uses the site's
// (CONTACT_EMAIL in ../routes.ts).
//
// In body text:  *phrase*  the paper's green emphasis
import { esc, rich, closingAndFooter } from './content.js';

const MAIL = 'mailto:info@gened.ai';
const PDF = '/zoovi/white-paper/how-ai-should-enter-the-classroom.pdf'; // WHITE_PAPER_PDF_HREF in ../routes.ts
const IMG = '/zoovi/white-paper';
// the site's clay icons, rendered in Blender for the Parents and Educators pages
const ICON = { bulb: '/zoovi/parents/icons/concern-2.png', puzzle: '/zoovi/parents/icons/concern-3.png', lens: '/zoovi/parents/icons/concern-4.png', sprout: '/zoovi/parents/icons/concern-5.png', steps: '/zoovi/parents/icons/concern-6.png', medal: '/zoovi/parents/icons/support-1.png', talk: '/zoovi/parents/icons/support-3.png', chat: '/zoovi/educators/icons/school-1.png', planner: '/zoovi/educators/icons/school-2.png', school: '/zoovi/educators/icons/school-3.png' };

export const paper = {
  series: 'State of AI in Education',
  issue: '01',
  title: 'How AI Should Enter the Classroom',
  subtitle: 'The Study Partner, Not the Tutor',
  by: 'GenEd',
  published: '2026-11',
  dateLabel: 'November 2026',
  pdf: { href: PDF, pages: 12, size: '10.5 MB', filename: 'GenEd White Paper - How AI Should Enter the Classroom.pdf' },
  /** One line for search results and link previews. */
  summary: 'AI is making information easier to access, but access to answers is not the same as understanding. A GenEd white paper on how AI can make learning more responsive to children while keeping teachers at the core.',
  cover: { alt: 'A teacher and five students around a table, smiling at Zoovi, a round lime learning companion with a friendly face on its screen.' },

  // the paper's opening question (p. 3)
  problem: {
    lead: ['A child asks an AI app a question and gets an explanation within seconds.', 'But has the child understood the concept?'],
    question: 'How can AI help children engage more meaningfully with what they are learning, *rather than simply provide more answers?*',
  },

  // the paper's three shifts, told once, each with its own picture
  shifts: [
    {
      id: 'guided', title: 'Guided, not answer‑led',
      body: ['A teacher does much more than explain a subject. An educational AI system should be designed with the same purpose in mind: supporting the process of learning, not just delivering information.'],
      // the paper's conversation with Zoovi (p. 5), shortened to its first and last turns
      chat: [['child', 'Why do we have day and night?'], ['zoovi', 'Great question! What do you think is moving, the Sun or the Earth?'], ['child', 'It’s day! And when it turns away, it’s night.']],
      line: 'The child does not just receive the answer. *They help build it.*',
      moves: ['Offer a hint', 'Explain it differently', 'Ask a follow-up', 'Encourage another try', 'Adapt to the child'],
    },
    {
      id: 'voice', title: 'Voice as the easy way in',
      body: ['Voice is the easiest way for a child to begin. Children speak long before they type.', 'A conversation feels encouraging rather than evaluative, and children ask more freely when it feels less restrictive than a menu, a form or an empty text box.'],
      icon: ICON.talk,
      from: 'Screen-first', to: 'Learning-first',
    },
    {
      id: 'visible', title: 'Learning made visible',
      body: ['Completing a chapter does not always reveal how well a child has understood it. Over time, AI can build a richer picture of each learner.', 'For parents, that means moving beyond asking whether homework is complete to understanding what their child is working on.'],
      icon: ICON.lens,
      signals: ['How they respond to hints', 'Where they hesitate', 'Which topics they revisit', 'How their confidence changes'],
    },
  ],

  principles: {
    title: 'Five principles for AI that puts *children first*',
    items: [
      ['Keep teachers at the core of learning.', ICON.school],
      ['Prioritise understanding over answers.', ICON.puzzle],
      ['Design around learning.', ICON.chat],
      ['Make learning more visible.', ICON.lens],
      ['Put children’s interests first.', ICON.medal],
    ],
  },

  // kept for the page's structured data (src/app/white-paper/page.tsx); the list itself is in the PDF
  references: [
    { text: 'OECD (2023). Digital Education Outlook 2023.' },
    { text: 'UNESCO (2023). Guidance for Generative AI in Education and Research; Global Education Monitoring Report 2023: Technology in Education — A Tool on Whose Terms?' },
    { text: 'Education Endowment Foundation (2025). Metacognition and Self-Regulated Learning: Guidance Report, Second Edition.' },
    { text: 'Butler, J. & Starkey, L. (2024). “OK Google, Help Me Learn: An Exploratory Study of Voice-Activated Artificial Intelligence in the Classroom.” Technology, Pedagogy and Education, 33(2), 135–148.' },
    { text: 'UNICEF (2025). Guidance on AI and Children, Version 3.0.' },
  ],
};

/* ------------------------------------------------------------------ helpers ------------------------------------------------------------------ */

const ARROW = '<svg class="arrow" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
const DOWNLOAD = '<svg class="wp-dl-i" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11M7 10l5 5 5-5M5 20h14"/></svg>';

/** A clay icon from the Parents and Educators pages (decorative). */
const clay = (src) => `<img class="wp-clay" src="${src}" alt="" width="512" height="512" loading="lazy" decoding="async">`;

/** Text: escaped, *phrase* as the paper's green emphasis. */
const t = (s) => esc(s).replace(/\*([^*]+)\*/g, '<strong class="wp-em">$1</strong>');

/** The download pill: label, then the page count and file size, quieter. */
const pdfLink = (cls = '', label = 'Download PDF') =>
  `<a class="pill wp-dl ${cls}" href="${PDF}" download="${esc(paper.pdf.filename)}" type="application/pdf">${DOWNLOAD}<span>${esc(label)}</span><small>${esc(`${paper.pdf.pages} pages · ${paper.pdf.size}`)}</small></a>`;

/* ------------------------------------------------------------------ the page ------------------------------------------------------------------ */

export function whitePaperHtml() {
  const p = paper;
  const [g, v, vis] = p.shifts;
  const num = (i) => `<span class="wp-num" aria-hidden="true">0${i + 1}</span>`;
  const body = (x) => x.body.map((b) => `<p>${t(b)}</p>`).join('');

  return `
  <section class="wp-hero" aria-labelledby="hero-h">
    <span class="wp-hero-disc a" aria-hidden="true"></span><span class="wp-hero-disc b" aria-hidden="true"></span>
    <div class="wp-hero-in">
      <p class="eyebrow">${esc(p.series)} · Issue ${esc(p.issue)}</p>
      <h1 id="hero-h">${esc(p.title)}</h1>
      <p class="wp-sub">${esc(p.subtitle)}</p>
      <p class="wp-meta"><span>By ${esc(p.by)}</span><span>${esc(p.dateLabel)}</span><span>${p.pdf.pages}-page white paper</span></p>
      <div class="ctas wp-hero-ctas">
        <a class="pill wp-start" href="#problem"><span>Read the summary</span>${ARROW}</a>
        ${pdfLink('ghost')}
      </div>
    </div>
    <img class="wp-hero-photo" src="${IMG}/cover.png" alt="${esc(p.cover.alt)}" width="827" height="466" fetchpriority="high">
  </section>

  <div id="tail" class="tail">
    <section class="wp-problem" id="problem" aria-labelledby="problem-h">
      <p class="eyebrow">The question</p>
      <p class="wp-problem-lead" data-reveal>${p.problem.lead.map((x) => `<span>${esc(x)}</span>`).join(' ')}</p>
      <h2 id="problem-h" data-reveal>${t(p.problem.question)}</h2>
      <p class="wp-problem-next" data-reveal>The paper’s answer: three shifts <span aria-hidden="true">↓</span></p>
    </section>

    <section class="wp-shift wp-shift-guided" id="${g.id}" aria-labelledby="${g.id}-h">
      <div class="wp-shift-text" data-reveal>
        ${num(0)}
        <h2 id="${g.id}-h">${esc(g.title)}</h2>
        ${body(g)}
        <p class="wp-shift-line">${t(g.line)}</p>
      </div>
      <figure class="wp-chat" data-reveal aria-label="A learning-led conversation with Zoovi">
        ${g.chat.map(([who, x], i) => `<p class="wp-bubble ${who}" style="--i:${i}"><b>${who === 'zoovi' ? 'Zoovi' : 'Child'}</b>${esc(x)}</p>`).join('')}
      </figure>
      <ol class="wp-moves" aria-label="What a learning companion can do">${g.moves.map((m, i) => `
        <li data-reveal style="--i:${i}"><span class="dot" aria-hidden="true">${i + 1}</span>${esc(m)}</li>`).join('')}
      </ol>
    </section>

    <section class="wp-shift wp-shift-voice flip" id="${v.id}" aria-labelledby="${v.id}-h">
      <div class="wp-shift-text" data-reveal>
        ${num(1)}
        <h2 id="${v.id}-h">${esc(v.title)}</h2>
        ${body(v)}
        <p class="wp-swap"><s>${esc(v.from)}</s><span aria-hidden="true">→</span><b>${esc(v.to)}</b> design</p>
      </div>
      <div class="wp-voice" data-reveal aria-hidden="true">
        <span class="wp-ring"></span><span class="wp-ring"></span><span class="wp-ring"></span>
        ${clay(v.icon)}
      </div>
    </section>

    <section class="wp-shift wp-shift-visible" id="${vis.id}" aria-labelledby="${vis.id}-h">
      <div class="wp-shift-text" data-reveal>
        ${num(2)}
        <h2 id="${vis.id}-h">${esc(vis.title)}</h2>
        ${body(vis)}
      </div>
      <div class="wp-signals" data-reveal>
        ${clay(vis.icon)}
        <ul aria-label="Signals that build the picture">${vis.signals.map((x, i) => `<li style="--i:${i}">${esc(x)}</li>`).join('')}</ul>
      </div>
    </section>

    <section class="wp-principles" aria-labelledby="pr-h">
      <p class="eyebrow">Where this leads</p>
      <h2 id="pr-h">${rich(p.principles.title)}</h2>
      <ol>${p.principles.items.map(([x, ic], i) => `
        <li data-reveal style="--i:${i}">${clay(ic)}<span class="dot" aria-hidden="true">${i + 1}</span><b>${esc(x)}</b></li>`).join('')}
      </ol>
    </section>

    <section class="wp-get" id="download" aria-labelledby="get-h">
      <img class="wp-get-cover" src="${IMG}/cover-page.jpg" alt="" width="714" height="1010" loading="lazy" decoding="async">
      <p class="eyebrow">${esc(p.series)} · Issue ${esc(p.issue)}</p>
      <h2 id="get-h">Read the <mark class="hl">full paper</mark></h2>
      <p class="lede">All ${p.pdf.pages} pages: the full conversation with Zoovi, the research behind each shift, the complete case study and the references.</p>
      <div class="ctas">${pdfLink()}<a class="pill ghost" href="${MAIL}"><span>Talk to Us</span></a></div>
    </section>
    ${closingAndFooter(null)}
  </div>`;
}
