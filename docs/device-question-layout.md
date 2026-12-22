# Zoovi device: question layout rules

The rules for showing a question on Zoovi's round screen. Every size is in **device pixels** on the 480 × 480 panel.

- **Part of:** `docs/device-ux-rules.md`, the rules for the whole device (colour, type, components, motion, sound, words). This file is its Questions chapter.
- **Visual reference:** `docs/device-question-lab.html`, built from real questions. Turn on its **Device pixels** view to see a screen as the panel draws it.
- **Words used here:** the things a child picks from are **choices** (pebbles, rows, words, pairs, cards), never "answers": a choice becomes the child's answer only once it is checked. A long question has a **question page** and a **choices page**.
- **When this file and the lab disagree:** fix whichever is wrong, then re-run the audit (section 13).

Signed off on 2026-12-16, with these decisions:

- **Numbers** are spoken first, with a touch number line as fallback.
- **Limits** follow the backend profile.
- **Colours** follow the brand palette.
- **Smooth text and shapes** come from extending the firmware's own `gfx` layer, not LVGL.
- **Back to the question** uses the Peeking page.
- **Choose one / many:** the focus wheel for maths working and choices over 45 characters; pebbles or the hug stack otherwise.
- **Fill the gap:** Sentence + words, handing over to Spotlight for sentences too long to share the screen.
- **Sort into groups:** Bowls for every question.

---

## 1. The panel

| | |
|---|---|
| Panel | 2.76″ round IPS, ST7701S, **480 × 480 px** |
| Density | **6.84 px per mm (174 ppi)**, 0.146 mm per px |
| Visible area | The full 480 px circle: centre (240, 240), radius 240 |
| Colour | **RGB565** (32 red, 64 green and 32 blue levels) over a 16-bit bus. Two 450 KB framebuffers in PSRAM |
| Frame rate | **25 fps** (every second refresh of a 50 Hz panel). One frame is 40 ms |
| Touch | CST836U, **one finger**. Tap slop 18 px, drag slop 12 px |
| Drawing budget | The UI loop has 20% of core 1. Redraw only changed regions; a still screen costs nothing |

The lab draws in a 414-unit circle. **1 lab unit = 1.159 px.** All numbers below are already converted to pixels.

## 2. Floors (never below these)

| | Floor | Why |
|---|---|---|
| Text | **18 px** | About 2.6 mm tall. The smallest size a 6–10-year-old reads at desk distance |
| Touch target | **56 px (8 mm)** on both sides | A child's fingertip. A target can be larger than what it draws (peek rows draw 39 px and touch 56 px) |
| Text contrast | **4.5 : 1** after RGB565 | Dimmed items after a verdict, and the outline of a used word, are inactive and may go lower |
| Stroke | **2 px** | 1 px lines break up on this panel |
| Text inside the circle | Every line keeps **28 px** from the rim at its own height | Lines wrap to the circle (section 5). Nothing is cut by the edge |

**When a layout can't meet a floor, it hands over to a layout that can. It never squeezes.** The hand-overs are listed with each answer type in section 8. The device never shrinks text below 18 px, and never cuts an answer the child is choosing from. There are three exceptions, each a preview of text that is whole one tap away:
- the focus wheel's peek rows end in "…";
- Spotlight's sentence window starts and ends with "…";
- the peeking page's key line is cut at a word.

## 3. Type

The device ships **4-bit smoothed bitmap fonts** (16 edge shades) at fixed sizes only. All text snaps to this ladder:

**16 · 18 · 21 · 24 · 28 · 32 · 40 · 52 · 60 px**

16 px is for the lab's own labels only. On the device, text starts at 18 px.

| Use | Family and weight | Sizes |
|---|---|---|
| Question text | Fredoka 600 | 24 → 21 → 18 when it shares the screen; up to 32 on its own page |
| Short choices (pebbles, capsules, words, numbers, maths steps, cards) | Fredoka 600 | Round pebbles up to 52; capsules, cards and words 24 → 18; the focus-wheel card 32 → 18; big numbers 60 (fractions 40) |
| Long choices and steps (rows) | Nunito 700 | 21 → 18 |
| Button labels, peeks, badges, legends, tick labels | Nunito 800 / Fredoka 600 | 21 (edge button), 18 everywhere else |

- **Line height:** 1.16 for questions; 1.5 for a fill-in sentence (the slots need room).
- **Every** piece of text follows the 18 px floor, including letter badges, pair numbers, tick labels and the digits of a stacked fraction (a fraction's digits are 0.78 of the line size, but never under 18 px).
- **Characters:**
  - The device stores plain ASCII. The renderer draws `-` between numbers as **−** and ` x ` between numbers as **×**.
  - A plain `a/b` is drawn as a **stacked fraction**: two numbers and a 2 px bar, each about 0.78 of the line size.
  - These need three extra glyphs (−, ×, the fraction bar) in each Fredoka size.
- **Flash budget:** about 12 font files (Fredoka 600 at 7 sizes, Nunito 700 at 2, Nunito 800 at 2), roughly 150–250 KB of the 16 MB flash. The 60 px size holds digits only. Record the real cost in the firmware's `docs/BUDGET.md`.
- **Hindi:** not possible until Mukta fonts are added. This is out of scope until a Hindi chapter exists.

## 4. Colour

Flat fills only: **no gradients, blur, glows or translucent tints.** They band or smear in RGB565. Depth comes from a **solid "lip"**: the same shape, 4–5 px lower, in a darker shade. Every colour below has been checked after RGB565 conversion.

| Token | Hex | Use |
|---|---|---|
| screen | `#FFF6DF` | Background (the face's own cream) |
| surface | `#FFFFFF` | Pebbles, rows, cards, the peeking sheet |
| line | `#EADCB8` | Surface outline (2 px) |
| lip | `#E2CD96` | Under a surface |
| panel | `#F3E6C6` | Quiet areas: hint button, peeks, letter badges |
| ink | `#1F2B15` | All text (14.5 : 1 on screen) |
| ink-soft | `#655B42` | Hint labels, "I heard" (4.5 : 1 or better on panel) |
| select | `#FBE023` / lip `#D2B60A` | A choice the child picked |
| right | `#287624` / lip `#1A5418` | A right answer; text on it is screen `#FFF6DF` (5.4 : 1) |
| action | `#A6CF08` / top line `#C3E14C` | The bottom button when it can be pressed; the "live" gap ring |
| try-again ring | `#7A2430` | A wrong pick: a 3 px ring on screen colour, never a red fill |
| dimmed | text `#B4AA8E` on `#FBF1D9` | Choices that weren't picked, after a verdict; everything while locked |
| pair 1–4 | `#A6CF08` `#FF8FA8` `#FBE023` `#7FC4E8` | Matching pairs (with a number, so colour is never the only cue) |
| group 1–4 | `#287624` `#FBE023` `#FF8FA8` `#A6CF08`; row tints `#DCE6CC` `#FDEB82` `#FFCDC9` `#E2EC98` | Sorting |

**No red anywhere for "wrong".** Zoovi's encouraging face and the wine ring carry it.

## 5. The screen, top to bottom

```
  y   46  ┌ question text starts (lines wrap to the circle, 28 px from the rim)
  y  232  │ question may run to here when it shares the screen
  y  387  │ content ends
  y  399  ├ edge button: flat top, bottom follows the rim 7 px inside it
  y  480  └
```

- **Question and choices share one screen when both fit at the floors.** The question goes at the top, and the choices start 12 px below its last line.
- **Otherwise the question gets its own page (section 6).** About 85% of real questions are 100 characters or fewer and share the screen.
- **Text follows the circle.** Each line is as wide as the circle allows at its height, less 28 px each side. A short question is centred. This is what stops it looking like a card squeezed into a circle.
- **The edge button** is the only control at the bottom:
  - It is the full chord at y 399, with a flat top and 35 px corner radius; its bottom follows the rim.
  - It is always there, and it always says what to do (section 7).
- **The right rim** belongs to the focus wheel's position indicator (section 8) and nothing else.

## 6. Long questions: two pages

When the question and its choices can't share the screen:

1. **Question page.** The question is alone, centred in the circle, at the largest ladder size that fits (up to 32 px), and Zoovi reads it aloud. The edge button, with a down chevron, names what waits on the next page in the child's words, never "Answers" (they are only choices until one is picked):

   | Answer type | Label |
   |---|---|
   | Choose one / many | "See the choices" |
   | Match pairs | "See the pairs" |
   | Fill the gap | "See the words" |
   | Put in order | "See the steps" |
   | Sort into groups | "See the cards" |
   | Number | "I'm ready" |

   Swiping up also turns to the next page.
2. **Choices page.** The choices (pebbles, rows, words, pairs, cards or the mic) get the whole circle from y 65 down, with the **peeking page** at the top:
   - **What it is:** the question page's bottom edge, shown as a white sheet on a 3 px lip. Its curved bottom dips to y 51.
   - **What's on it:** a 39 × 6 px grab handle, plus a speaker glyph and the question's key line (Nunito 800, 18 px). The key line is the sentence ending in "?", or else the first clause, cut at a word to about 28 characters.
   - **Going back:** tapping the top 60 px, or swiping down from the top 170 px, slides the question page back and Zoovi reads it again.

A question is never scrolled, and a question line is never cut by the edge. This replaces the firmware's current scrolling page.

## 7. The edge button

It carries the instruction, so there is **no type label anywhere on the screen**.

| Situation | Look | Label |
|---|---|---|
| Nothing answered yet | panel, ink-soft, not pressable | What to do, plus progress rings where the card itself shows the count: "Pick one", "Pick all that fit", "Match the pairs ●○○", "Fill the gaps ●○", "Tap in order ●○○", "Say the number 🎤" |
| Answer ready | action (lime), springs in (9 frames) | "Check →"; for a spoken number, "Yes, that's it ✓" |
| Waiting for the verdict | action, three bouncing dots | "Checking" |
| Right | right (green), not pressable | "You got it ✓" |
| Wrong | surface, wine text, not pressable | "Not quite" |
| Answered but not counted (`outcome: quarantined`) | panel, not pressable | "Thanks!" |
| Zoovi still presenting | panel, a small sound wave | "Listen to Zoovi" |
| Answer not recorded (no reply, or a transport error) | action | "Check again →": re-sends the same `check_answer` with the same `request_id` |
| No answer for 10 s | the hint label | Bounces twice (2 × 22 frames) |

**The verdict belongs to the server.** The device shows it and holds it; it never offers its own "Next" or "Try again". After the hold, the server takes the card away (`check_closed`) and the tutor moves on, or it sends the same question again as a fresh `check_card` when the lesson gives a retry. "Choose many" never shows how many to pick: the card carries only `selection: multiple`, and a count would give part of the key away.

Matching, ordering and sorting **check themselves** 650 ms after the last piece goes in. Their button never says "Check".

**Sorting has no edge button.** Its bowls fill the bottom of the circle. The deck card and Zoovi's voice give the instruction, and the states move next to the card (section 8, Sort).

## 8. Answer types

The default layout comes first; a hand-over is used only when the default can't meet the floors.

### Choose one / choose many

The device picks one layout per question from its choices. Check these in order and use the first that matches:

| The choices are… | Layout |
|---|---|
| any choice is **maths working** (comma-separated equations), or **any choice is over 45 characters** | **Focus wheel** |
| every choice is **9 characters or fewer** | **Pebbles: circles** |
| every choice is **26 characters or fewer** | **Pebbles: capsules** |
| anything else | **Hug stack** (rows) |
| rows that can't fit at 18 px with 56 px targets, even with the question on its own page | **Focus wheel** (hand-over) |

- **Pebbles**:
  - **Circles:** diameter 144 / 125 / 100 / 102 / 97 px for 2 / 3 / 4 / 5 / 6 choices.
    - Up to 4 choices sit in one row with a slight smile curve; 5 or 6 sit in two rows. Gap 14 px.
    - Text is Fredoka at up to 0.38 × the diameter.
  - **Capsules:** 2 columns, 65–90 px tall, at most 199 px wide, radius 35 px.
- **Hug stack** (rows):
  - **Shape:** each row is as wide as the circle allows at its height, less 16 px, and **as tall as its text needs (at least 56 px)**. Gap 6 px; the question sits 12 px above the first row.
  - **Even rhythm:** if a set's row heights differ by one line or less, every row takes the tallest height. Only rows that differ by more keep their own height.
  - **Centred:** when there's room left, the block moves down by half the spare space (at most 42 px) and is measured again, because lower rows are narrower.
  - **Corners:** one-line rows are pills. Taller rows get 32 px corners, so their ends don't waste width.
  - **The left:** a 35 px letter badge (A–F, Fredoka 18 px), then the text left-aligned (Nunito 700, 21 → 18 px).
  - **The right end** (58 px kept clear on every row) holds the row's one mark:
    - *choose many:* a 32 px pick ring, which fills dark with a yellow ✓
    - *right:* ✓ on a yellow disc
    - *wrong:* ✕ in a wine ring

    The badge turns dark with a yellow letter when picked, yellow on green when right.
  - **Arrival:** rows come in one frame (40 ms) apart, top to bottom.
- **Focus wheel** (maths working, long choices, and the hand-over):
  - One choice at a time, on a card across the widest band (at least 151 px tall). The choices before and after it peek above and below: 39 px visible, 56 px touch.
  - A letter badge sits top-left and a pick ring top-right, which fills with a ✓.
  - Maths working stacks one step per line, **aligned on "="**.
  - Drag 40 px to turn the wheel, or tap a peek; tap the card to pick.
  - The right-rim indicator is an 8 px track at radius 228 px. A green capsule marks where you are; yellow dots mark picks.
- **Many:** the button's rings count picks. Tapping a picked choice un-picks it.
- **Selected:** select fill and lip, and the element springs (8 frames).
- **Right:** green, a yellow ✓ (inside the row's right end; on a pebble, at its top-right), and the others dimmed.
- **Wrong:** the wine ring, ✕ and a wobble (12 frames); the child tries again.

### Match pairs
- **Threads** when every entry is 18 characters or fewer, with 4 rows at 56 px or more. Two columns 51 px apart. Tap one side, then the other, and a coloured 8 px thread ties them.
- **Focus match** otherwise (the hand-over):
  - The side with the **longer** entries becomes a focus wheel of cards. The **shorter** side waits below as targets: capsules 56 px tall when 16 characters or fewer, otherwise rows.
  - Tapping a target ties it to the card, and the wheel moves to the next untied card.
  - Each pair shares a colour **and** a number (on the 35 px card badge, a 30 px target badge and the rim). Tapping a tied target unties it.

### Fill the gap
- **Sentence + words** (default):
  - The word bank's space is reserved first. The sentence (lines wrap to the circle, line height 1.5) takes what is left, centred.
  - Gaps are chunky slots. They aren't numbered: the live ring shows which one fills next.
  - **One slot is always live** (2.5 px action ring on a pale lime fill). Tapping a word fills the live slot, and the next empty slot goes live. Tapping a slot makes it live, or empties it.
  - Words are Fredoka 24 px capsules, 58 px tall. A used word leaves a 2 px outline in its place, so the bank doesn't jump. Tapping the outline returns the word.
- **Spotlight** (the hand-over when the sentence can't share the screen with its word bank at 18 px): the long-question two-page pattern from section 6, applied to a sentence.
  - **Question page:** the whole sentence, with the gaps shown as `___`, read aloud.
  - **Choices page:** under the peeking page, only the words around the gaps, big: from about 26 characters before the first gap to just after the last, with `…` where it's cut. The same live slot and word pebbles as Sentence + words.
  - **When it triggers:** all 204 real gap sentences fit Sentence + words today (the longest is 226 characters). Spotlight exists for sentences up to the 500-character limit. In the lab, a 428-character test sentence hands over cleanly at 18 px.
- **Content:** use only the sentence after the prompt's `\n\n`. The part before it repeats the same sentence.

### Number (spoken first)
- **Say it** (default; matches the firmware today):
  - A 125 px action-coloured mic disc with a soft halo, which pulses only while listening.
  - Once Zoovi hears a number: "I heard" (ink-soft) over a 121 px surface disc with the number at 60 px (fractions at 40 px).
  - Buttons: **"Say again"** and **"Use the line"** (163 × 56 px, side by side above the edge button). Before anything is heard, only "Use the line" shows.
  - The edge button says "Yes, that's it".
- **"Place it on the line" questions** (the prompt contains "number line", "on the line", "mark", "locate" or "place … line") **open on the line straight away.**
- **Rainbow dial** (the line):
  - The number line is a smile arc under the question: centre (240, 174), radius 188 px, 21 px stroke. The part up to the bead is lime.
  - Ticks are 2–3 px, with labels inside the arc. Long lines label every 2nd or 5th tick, and always the last.
  - The value sits big in a raised disc in the arc (60 px; fractions 40 px).
  - **− and +** (56 px, at ±130 px, y 364) step exactly one tick. Every line has them, because ticks on long lines are closer than a fingertip.
- **Hop ruler** is the alternative line: straight, with dotted hop arcs.
- **Firmware change:** the touch line is new. The device can only take spoken numbers today.

### Put in order (needs the format declared on the device)
- **Tap to number:**
  - Rows that follow the circle (at least 56 px).
  - Tapping a row gives it the next number. Empty rows show a faint ring with the number a tap would give.
  - Tapping a numbered row undoes it and every number after it.
- **Pick next:**
  - "What comes 2nd?" shows only the steps left. The step just placed stays in view above it as a peek, so the child keeps track; tap it to take it back.
  - Step beads (37 px, numbers at 18 px) show progress once something is placed.
  - If the first pick can't fit, the first pick hands over to Tap to number.

### Sort into groups (needs the format declared on the device)

Every group has a **shape as well as a colour**, so groups never depend on colour alone:

| Group | Shape | Colour |
|---|---|---|
| 1 | ● circle | `#287624` |
| 2 | ▲ triangle | `#FBE023` |
| 3 | ■ square | `#FF8FA8` |
| 4 | ◆ diamond | `#A6CF08` |

Yellow and lime shapes get a 2 px ink edge on white. A sorted card takes its group's row tint: `#DCE6CC`, `#FDEB82`, `#FFCDC9` or `#E2EC98`.

**Bowls is the layout for every sorting question**, whatever the number of groups (2–4), the length of their names or the number of cards. Tag each and Group rows remain in the lab as alternatives; the device doesn't use them.

- **Bowls:**
  - **The deck:** a card (65 px tall, Fredoka 24 → 18 px) comes off a stacked deck at the top, with an "N left" badge on its corner.
  - **The bowls:** the bottom of the circle, 16 px below the card, becomes the bowls, laid out by group count:
    - **2 groups:** two halves.
    - **3 groups:** two side by side, with the third across the bottom.
    - **4 groups:** a 2 × 2.
    - The two rows split the height 48 / 52, because the glass narrows the bottom row.
  - **Each bowl** is its group's colour, with 28 px inner corners and 9 px screen-colour gaps, and the round glass clips its outer edge.
  - **The label:** the group's shape and name (Nunito 800, 21 → 18 px, as many lines as it needs). It is centred in the part of the bowl the glass shows, a little high in a bottom bowl.
  - **Tapping a bowl** drops the card in, and the bowl's dot count pops.
  - **Wrong:** the bowl holding a misplaced card takes a 7 px wine edge, and the misplaced dot gets a wine ring. A round "try again" sits beside the card.
  - If a name can't fit at 18 px with the question on screen, the question moves to its own page (section 6) to give the bowls more room.
  - **States without an edge button:**
    - **Check again** (not recorded): a 56 px round button beside the card. Wrong has no button: the bowl's wine edge holds until the server sends the question again.
    - **Locked:** the bowls take their pale tints and the card dims. Nothing can be tapped.
    - **No answer for 10 s:** the deck card bounces twice.
- **Tag each** (alternative): pick a group from buttons across the top, then tap cards into it. When the groups or cards don't fit, it hands over to Group rows.
- **Group rows** (alternative): one card at a time, with the groups below as full-width rows.

## 9. States

Every answer type has: idle · selected · checking · right · wrong · question too long · **locked** · **not recorded** · **no answer yet**.

- **Locked** (Zoovi is still presenting, `answerable: false`): everything is dimmed, touches do nothing, and the edge button says "Listen to Zoovi". When the answerable copy of the same question arrives, the screen unlocks in place.
- **Checking:** the selection holds, and the edge button shows dots for at most 8 s.
- **Verdict:**
  - It stays on screen **at least 2 s and at most 8 s** (firmware rule).
  - On right, the colour lands first. Zoovi's face moment follows 520 ms (13 frames) later: an iris to the full face, ("correct" or "encourage"), a hold, then an iris back.
- **Not recorded:** the child's choice stays, and "Check again" re-sends it with the same `request_id` (the server replays the first result if it did arrive). A `stale_check` refusal is never re-sent: the card the lesson moved past is replaced by the next one.
- **Answered but not counted** (`check_closed` with `outcome: quarantined`): the choice stays picked, with no right or wrong colour, and the button says "Thanks!".
- **After a verdict:** the device waits for the server. `check_closed` takes the card off the screen; a new `check_card` for the same item is a retry and opens fresh.
- **No answer for 10 s:** the edge button bounces twice, and Zoovi can repeat the instruction.

## 10. Motion (25 fps)

Durations are in frames of 40 ms. Each move redraws only its own region, and nothing moves on a resting screen.

| Moment | Frames | Redraws |
|---|---|---|
| Press / pick (spring 0.88 → 1.05 → 1) | 8 | the element |
| Edge button becomes pressable | 9 | the edge button |
| Wheel turn / next card | 8 | the wheel band |
| Question ↔ choices page (slide 80 px plus a fade) | 10 | whole screen (the heaviest) |
| Checking dots | every frame, at most 8 s | the button label |
| Right: colour, then ✓ pop | 1 + 12 | the answer |
| Right: confetti (16 dots) | 22 | dot regions |
| Zoovi's face moment | 16 in, hold, 16 out (starts +13) | whole screen |
| Wrong: wobble | 12 | the answer |
| Listening halo / Zoovi talking wave | every frame while it lasts | the halo or wave only |
| No-answer nudge | 2 × 22 | the edge button |

The "live gap" and checked choices are **still**, not pulsing. Reduced motion: every animation becomes a cut.

## 11. What the firmware needs

Changes to the firmware repo, in order:

1. **4-bit smoothed fonts:**
   - A converter (today's `tools/ttf_to_gfxfont.py` is 1-bit only).
   - Alpha-blended glyph drawing in `gfx::drawText`.
   - The ladder fonts from section 3, plus −, × and the fraction bar.
2. **Smooth shapes:** use the face renderer's smooth-edge rasteriser (`zface_core.c`) for circles, rounded rectangles, arcs and the edge button. Only edge pixels blend; fills stay as fast row runs.
3. **The palette and flat style** of section 4, replacing the cards' blue / light green / pink.
4. **Text that follows the circle** (per-line chord width) and the **two-page question**, replacing the scrolling page.
5. **The edge button** with its labels, replacing "Done".
6. **The touch number line** as the spoken number's fallback, and opening on the line for "place it" questions.
7. **Declare the backend's limits** (section 12) in `init` capabilities, instead of 80 / 2000 / 70 / 13.
8. **The no-answer nudge**, if the product wants it.
9. **The ordering and sorting formats.** Today the device refuses them as `format_not_declared`.

Measure each change with `perf` on a board, and add a `docs/BUDGET.md` ledger row. Expected cost: text blending is about 1–2 ms per full card redraw, paid only when something changes; shape edges add a few percent of pixels.

## 12. Limits and content rules

**Limits** (backend profile `gened-p4-touch-v1`; the device must declare the same):

| | Limit |
|---|---|
| Choose one / many | at most 6 choices · 60 characters a choice · 300-character question |
| Match pairs | at most 4 pairs · 45 characters an entry · 160-character question |
| Fill the gap | at most 2 gaps · 6 bank words · 14 characters a word · 500-character sentence |
| Number | no position limit declared yet. Proposed: **at most 31 positions**, the densest real line plus one |
| Put in order (`sequencing`) | not declared yet. Proposed: `max_entries 5`, `max_chars 63`, `max_stem_chars 300` (the longest real: 5 steps, 63 characters) |
| Sort (`grouping`) | not declared yet. Proposed: `max_entries 9`, `max_groups 4`, `max_chars 66`, `max_stem_chars 300`. One `max_chars` covers the cards **and** the group names (the longest real card is 66 characters, the longest name 33); all fit Bowls at the floors |

**For question writers and the generator:**

- **End the question with the actual question, ending in "?".** That sentence becomes the peeking page's key line.
- **Fill the gap:** don't repeat the sentence before the `\n\n` break.
- **Number lines:** the range must not give the answer away. "Place 628" on a line from 627 to 629 is too easy; use 600–700 in tens.
- **Maths working in a choice:** write it as comma-separated equations (`25 - 6 = 19, 19 - 6 = 13`) so the device can set it as steps.
- **Choices:** 9 characters or fewer get round pebbles (the best layout). Up to 26 get capsules, and up to 45 get rows. Longer choices, and maths working, go to the focus wheel, which shows one choice at a time, so the child can't compare choices at a glance. Say less where you can.
- **Plain characters only.** The device draws −, × and fractions itself.

## 13. Checking a change

1. Open `docs/device-question-lab.html`. Look at the changed answer type in **Browser**, **25 fps** and **Device pixels** (point at the screen for the 4× magnifier).
2. Run the audit: every answer type × layout × real question within the limits × 9 states (idle, selected, right, wrong, locked, not recorded, not counted, no answer, question page). That is **774 screens** today, plus 18 for the Spotlight test sentence.
   - Every screen must meet the floors in section 2.
   - It also checks the computed size of **every rendered piece of text**, not only the text that auto-fits.
   - At the last check, all 774 passed and no text was under 18 px.
3. On a board: `perf` while the card is idle, picked, turning and in its verdict, plus a ledger row.

## 14. Data findings, for the backend

- The blank prompts repeat their sentence before `\n\n`. Authoring builds the stem as instruction + `\n\n` + sentence (`gened_ingestion/authoring/design.py`, `construct`); some instructions copy the sentence. A validation check that the instruction does not contain the sentence fixes it at the source.
- Some number-line ranges give the answer away.
- There are no 2-choice questions in these chapters (3 is the fewest).
- In the sample of 19 chapters, **169 ordering and sorting questions** are refused by the device today, because those formats aren't declared.

## 15. The backend contract (checked 2026-12-16)

Checked against the backend: ADR 0052 and its amendments, `DEVICE_CARD_DESIGN_ALIGNMENT_PLAN_v1`, the profile `data/devices/gened-p4-touch-v1.json`, `gened_learning.device_checks` and `gened_voice.protocol`.

**Already agrees, nothing to change:**
- Choices are touched; numbers are spoken, shown as "I heard" (`answer_heard`) and confirmed by touch. The number line sends the same `numeric` answer.
- Plain ASCII on every card (`not_ascii`); the device draws −, × and fractions from ASCII.
- The locked preview (`answerable: false`, drawn `show_after_ms` into the reply) is the **Locked** state.
- The server counts characters only and the board chooses the layout (D5). Every layout and hand-over in this book is the board's.
- The server's 500-character question limit (`device_policy`) is what Spotlight is built for.
- Formats arrive one by one: ordering and sorting need only their names and limits in `capabilities`.

**Fixed in this book after the check:**
- Right and wrong had local "Next" and "Try again" buttons. The verdict and what follows it are the server's (section 7).
- "Choose many" showed how many to pick. The card doesn't carry that count (section 7).
- The quarantined outcome had no state. It is now "not counted" (section 9).
- The sorting limit used a separate group-name length. The contract has one `max_chars` for cards and names (section 12).

**Decisions to make (owner):**
1. **Profile vs board.** The profile file must equal the board's declaration byte for byte (plan D2). Today they differ: the profile says choices 60 / 300, matching 45 / 160, blanks 14 / 700; the board declares 80 / 2000, 70 / 2000, 13 / 2000. This book follows the profile. The firmware's `declarationJson()` must change to match it in the same commit (blanks words become 14, not 13).
2. **Number lines.** Declare `max_positions 31` for `number_line` and `slider` (the key exists; nothing is declared today).
3. **A layout preview in the partner portal.** Plan D5 says "no layout hint on the server or in the partner UI". Showing schools the question as the device draws it (this lab's renderer) needs D5 amended: a preview rendered from these rules, not a server decision.
4. **Self-checking matching, ordering and sorting.** A scored wrong answer uses up a question candidate. Checking 650 ms after the last piece gives the child little time to undo a slip. Keep it, or give these formats a "Check" like the others.

**Not covered by this book yet:**
- **Read-along.** `check_card.sentences` and the `read_along` frame say which sentence or option is being spoken. Proposed: the spoken sentence takes ink while the others are ink-soft (no tint fills, section 4); on a two-page question the device turns to the choices page when the first option is spoken.
- **Server buttons** (`button {id, label ≤ 16}`, e.g. Skip during reading). Proposed: one takes the edge button's place when no card is up, and never shares a card's screen.
- **Pictures** (`figure`): never shown with a question card, so they are outside this book.
