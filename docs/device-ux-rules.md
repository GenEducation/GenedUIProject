# Zoovi device: UX rules for the whole device

The rules for every screen on Zoovi's 480 × 480 round display. Every size is in **device pixels**.

- **Visual reference:** `docs/device-lab.html`. Every component and state is clickable there, with a **Device pixels** view (RGB565, masked to the glass) and a **25 fps** view.
- **Questions:** `docs/device-question-layout.md` holds the question rules. It is this book's Questions chapter and follows everything below.
- **Scope:** design only. The firmware is unchanged until the implementation docs are written.

Status: **Phase 0 (the system) drafted 2026-12-16 and refined once (look and feel, home cards, feedback, motion and sound); waiting for sign-off.** Phases 1–4 (home, lesson, system screens, face moments) follow.

---

## 0. Brief changes and open decisions (2026-12-16)

**Settled by the owner:**
- **Zoovi's face appears only at start-up and while Zoovi is teaching or speaking.** No peeking eyes, no small face on home or settings, and no face on screens where Zoovi is silent. This overrides the home-card header (10.2), the status-strip examples over the face (10.8) and the "Zoovi says" bubble pointing at a face (10.5): a bubble shows only while Zoovi speaks.
- **Icons stand alone.** Navigation icons carry no labels; the device shows values (82%, Home 5G) but never explains what an icon is. A custom icon set is drawn for the device.
- **Premium for students** is the bar for every look.
- None of the three layouts (Orbit, Vertical stack, Conversation first) was chosen. Layout waits until the look is picked.

**Current proposal: the Zoovi theme** (lab: **Theme**, at the top). It is one system for every screen, built on the real 480 px circle:
- **The ring:** a 10 px band at radius 231 around the glass. At rest it shows today's parts; in a subject, its colour; in a chapter or a lesson, the chapter's parts; in a list, how far you have scrolled.
- **The row:** one row for every list (subjects, chapters, settings, a question's choices). Each row is 364 × 68 px with 34 px corners, a 48 px colour disc (an icon or the chapter number), the title in Fredoka 24 → 21, a value line in Nunito 18, and a mark on the right (✓ done, ● new, or a pie for how much is done). Near the rim a row shrinks as a whole, like a watch list, rather than being squeezed. Its second line fades first, and below 0.75 scale the row is hidden. Four rows show at once; drag to scroll.
- **The header:** back plus where you are, centred at y 66, on a paper band the list scrolls under. Swiping right does the same.
- **Colour:** warm paper with a soft dithered vignette. Each subject owns one colour, carried from its disc in Subjects, to the ring in Chapters, to the full-glass chapter page, to the ring during its lesson.
- **The flow:** Zoovi at rest → tap → Home (today's lesson as one big card, then three unlabelled icons: subjects, Curious Mode, settings) → Subjects (every subject a row) → Chapters (every chapter a row, the current one filled) → the chapter (its colour fills the glass, with one play button) → the lesson (Zoovi's face, the ring showing the parts) → questions (same paper, ring and rows).
- **Data:** Maths Mela's 18 chapters and Our Wondrous World are real. English, Hindi, Art and Music are samples, to show a long subject list.

**Round 2 of the theme (owner: change the list rows and the home screen; keep the ring, header, paper and subject colours).** Two options for each, in the lab under Theme:
- **Home, Bento:** the glass is tiled edge to edge and clipped by the circle. Today's lesson is the top half in its subject colour (chapter, title in Fredoka 40, play and "Part 3 of 5"). The bottom is cut into three colour tiles (Subjects, Curious Mode, Settings), icons only, with 8 px gaps.
- **Home, Big play:** the title above one 136 px play button wrapped in the lesson's five parts. Three icon discs (68 px) sit on the bottom arc.
- **Lists, Focus:** dropped (owner, 2026-12-16). Browsing one item at a time is slow for subjects and chapters.
- **Round 3: playful navigation (owner: tiles too plain; three subjects for now; make it fun).** This replaces Tiles for subjects and chapters:
  - **Subjects are planets on a revolving orbit** (owner liked the idea; round 2 adds the revolve and the craft):
    - **The orbit:** three planets ride one tilted orbit (centre 240, 176; 150 × 64 px), drawn faint and dotted. Each planet's size and stacking follow its depth: 224 px at the front, 89 px at the back (size grows with the square of depth, so the back planets stay small). Sizes come from **8 pre-made steps** (89, 108, 128, 147, 166, 185, 205 and 224 px), the pictures the device keeps. Planets at the back are a little less saturated.
    - **Turning:** tapping a back planet turns the whole orbit (the shorter way, 13 frames, ease-out) until that planet is at the front. A swipe turns it by one planet. A drag turns it live under the finger and snaps to the nearest planet on release; a short flick still moves one.
    - **Going in:** tapping the front planet sends out an **iris**: a circle of the subject's colour grows from the planet until it fills the glass (8 frames), then the trail fades in. (The lab's first version scaled the planet up 4×; that is too costly without the hardware scaler.)
    - **Each planet is a crafted world:** a lit sphere (light from the top left), a soft shadow on its night side and a rim highlight.
      - Maths Mela has a gold Saturn-style ring and a band of counting beads.
      - Our Wondrous World has green continents and white clouds.
      - English has bands and craters.
    - **Moons:** a gold moon for every chapter finished (up to 6) on a tilted orbit round the front planet. They **rest** while nothing happens, and swing a quarter turn once (15 frames) when a planet arrives at the front.
    - **Names inside the planets:** each planet carries its subject's name (Fredoka 600, cream). The front planet uses 28 → 24 → 21; the small ones use 18, wrapping to three lines if needed. Surface details (continents, clouds) stay off the middle, where the name sits.
    - **Under the orbit:** only the progress, "2 of 18 chapters done" (Nunito 800, 21 px) with the subject's colour dot. The ring shows that subject's chapters.
    - **The sky:** a few still stars on the paper. Nothing moves on this screen at rest.
  - **Chapters: one chapter in focus on a horizontal trail** (round 3, 2026-12-16; replaces the vertical trail, where stones, cards and doodles fought for space and names vanished at the rim):
    - **The ground:** the subject's colour washed into the paper (10% → 18%), with a few doodles of that world high and low, away from the words. The header shows the mini planet and the subject's name.
    - **The trail** runs across the widest band of the glass (y ≈ 228) on a gentle wave, with stones 150 px apart. The walked part is a solid road with a white centre dash; the road ahead is dotted.
    - **The focused chapter** sits in the middle as a 120 px platform with a lime halo. It shows its state:
      - a gold star (done)
      - a play triangle (in progress)
      - a dashed rim and a lime dot (new)
    - **Every other chapter** is the same platform at 58% scale, with no words. Only the two neighbours on each side show. A stone changes size in **4 pre-made steps** (58%, 72%, 86%, 100%), not a smooth scale.
    - **Words, for the focused chapter only,** under the trail:
      - the title in Fredoka 32 → 28 → 24, at most two lines
      - a state line in Nunito 800, 21 px: ✓ Done, Part 3 of 5, or New
    - **One edge button:** **Continue** (in progress), **Start** (new) or **Play again** (done). It opens the chapter.
    - **The ring is the chapter map:** one segment per chapter round the glass, starting under the header and leaving a 64° gap there. Done chapters are in the subject's colour, the current chapter is lime, and new ones are white. The focused chapter's segment is thicker, with an ink dot beside it.
    - **Moving:**
      - Swipe or drag sideways; it snaps, and a short flick moves one chapter.
      - Tap a neighbour to focus it; tap the focused stone (or the button) to open it.
      - Slide round the ring or tap a segment to jump.
      - **My chapter:** a 56 px chip under the header appears when the focus has wandered off the current chapter; tap it to come back.
      - Back from a chapter returns to the trail with that chapter in focus. Swiping right from the first chapter goes back to the planets.
  - **No chapter page** (owner, 2026-12-17): the trail's button (Continue, Start, Play again) and a tap on the focused stone go straight into the lesson. The button reads "Opening" with three dots until the lesson fades in.
  - **Home: the launchpad** (2026-12-17; replaces Bento and Big play):
    - **Getting there:** at rest the screen shows the whole of Zoovi; a tap or a swipe up opens the home. Swipe down returns to rest.
    - **The sky:** the same paper, still stars and faint dotted orbit as the planets screen, so home and subjects read as one place.
    - **The middle is the subject you are in, as its planet** (160 px, y 192), carrying its name inside (cream Fredoka 28 → 24), as on the planets screen. A 72 px lime play badge sits on its lower right, clear of the ring. Tap the planet, or the **Continue** edge button, to go straight into your chapter ("Opening", then the lesson).
    - **Your chapter, below:** its name (Fredoka 32 → 24, one line) and its five parts as markers joined by a line: done parts in the subject's colour, the current one a larger lime dot with a white rim, parts ahead white with a beige rim.
    - **Two moons on the ends of the dotted orbit** (centre 240, 196; 168 × 56), no labels:
      - **left (x 72):** a white 84 px moon holding three tiny planets, which opens the planets (swipe left does the same)
      - **right (x 408):** a plum 84 px moon with the question mark, which opens Curious Mode (swipe right does the same)
    - **The gear:** a soft beige 56 px disc at the top, which opens Settings.
    - **The ring:** today's learning, in the subject's colour.
    - **Arriving (once):** the planet rises 14 px into place (8 frames); the moons glide along the back of the orbit to its ends (13 frames); the play badge pops once. Then nothing moves.
    - **On the device:** the screen is still and drawn once. The planet is the same pre-drawn picture the orbit uses, and the arrival redraws only the orbit band once, for 13 frames.
- **Lists, Tiles (superseded by round 3):** a two-column grid of 176 × 148 tiles that scrolls with a finger, and the last row can scroll up to the middle of the glass.
  - **Subject cards** carry only two things: the subject's **name** (Fredoka 24 → 21 → 18, at most two lines) and a **progress ring** with "2 of 18" beside it, on the subject's colour.
  - **Chapter cards** carry the chapter's **title** (Fredoka 24 → 21 → 18, at most three lines) and its **state** along the bottom:
    - **✓ Done**, in the subject's colour.
    - **Part 3 of 5**, with a ring; the card in progress is filled with the subject's colour.
    - **● New**, a lime dot.
  - **No chapter numbers anywhere** (owner, 2026-12-16). This covers the cards, list rows, the chapter page and home. In list rows the colour disc shows the state instead: ✓, a ring, or a dot.
  - **No subject icons anywhere** (owner, 2026-12-16): an icon can't stand for a subject. Headers mark the subject with a colour dot instead, and list rows put the progress ring in the colour disc. Chapters are white tiles with a big number and the title, with the chapter in progress filled. Near the rim a tile shrinks to stay inside the glass.

**Settled (second round):** at rest the screen is Zoovi's whole face. From there the student reaches subjects, chapters, Curious Mode and settings. The six looks below were judged **not premium enough and the wrong style**.

**Open: navigation from the face.** Three premium ways round the device are in the lab under **Navigation**. Each is live and runs the same six tasks:

| | Tiles | Drawer | Dial |
|---|---|---|---|
| From Zoovi | swipe sideways | swipe up (places) / down (controls) | tap |
| Places | full-screen colour tiles: Continue, Subjects, Curious, Controls | a curved list: the middle row is big, the rest fall away to the rim | round a tick ring; the middle names the chosen one in big type |
| Go in / back | tap a tile / swipe right | tap the middle row / swipe right, or down at the top | tap the middle / swipe down |
| Style | "Lacquer": rich full-bleed colour per place, cream type | "Glass": dark navy with depth, one mint accent | "Porcelain": warm white, fine ticks, one colour per place |
| Today's lesson | 1 swipe + 1 tap | 1 swipe + 2 taps | 3 taps |

Shared by all three:
- Controls are **icons only**, with each state shown as a ring (volume, mic, Wi-Fi, battery). The gear opens full settings behind the grown-up hold.
- Chapters and settings use the same curved list (or the dial, in Dial).
- A chapter opens on a big title with its parts round the rim and one play button.

**Smooth gradients are allowed again.** The device draws them with a 4 × 4 ordered dither, so RGB565 doesn't band. The lab's **Device pixels** view now applies the same dither. This replaces the "flat fills only" rule in section 4 for backgrounds. Surfaces and text stay flat.

**Superseded: the look.** Six directions are in the lab under **Looks**, each on the same five screens (home, settings, a question, start-up, icon set):

| Look | In one line |
|---|---|
| **Pixel Craft** | the panel's pixels as the style: 4 px grid, stepped corners, a one-pixel hard shadow, pixel icons and a bitmap label font |
| **Dot Matrix** | an LED-sign panel: dark, a faint grid of unlit dots, icons and labels lit dot by dot, one hot orange |
| **Riso Print** | two inks on paper (blue and fluorescent pink), slightly out of register, crisp halftone dots |
| **Instrument** | an engineered object: graphite on warm white, a tick ring on the rim, thin precise icons, one orange |
| **Midnight** | dark navy, flat mint and lilac lines, soft panels; a calm watch face |
| **Bold Cut-out** | warm paper, thick navy outlines, coral and teal, hard offset shadows |

**Start-up in every look** shows the whole of Zoovi, full screen, on the look's own background, with only a small loading line along the bottom edge. In the dark looks (Dot Matrix, Midnight), Zoovi's eyes and brows turn light so the face reads on a dark screen.

Pixel Craft and Dot Matrix use a 5 × 7 bitmap font and 16 icons drawn on a 12 × 12 grid. Those are the cheapest things the device can draw: they are bitmaps, like its fonts today. Content (titles, questions, choices) stays in smooth type in every look.

## 0.1 Layout: tried, not chosen

Phase 0's parts fit any layout. The whole-device layout is being chosen between three clickable layouts in the lab (**Layouts** in the rail). Each one runs the same six tasks: start today's lesson, pick a new chapter, go back, open Settings, no internet, and end a lesson.

| | Orbit | Vertical stack | Conversation first |
|---|---|---|---|
| Home | Zoovi small in the centre; items around the rim | Zoovi full; pages below it | Zoovi asks a question |
| Move | drag round the rim; tap the bottom item to zoom in | swipe up/down between pages, sideways inside | tap (or say) one of 2–3 answers |
| Back | back chip, tap Zoovi, swipe down | tap the peeking eyes, swipe down, back chip | "Never mind" |
| Zoovi | always in the centre | eyes peek over every page | between the question and the answers |
| Today's lesson | 2 taps | 1 swipe + 1 tap | 1 tap |
| Pick a new chapter | about 6 taps | 2 swipes + 3–4 taps | 4–5 taps |
| Grown-ups | Settings in the orbit, behind a 3 s hold | the last page, behind a 3 s hold | a lock at the left edge, behind a 3 s hold |
| Drawing cost | highest (the ring redraws while turning) | middle (page slides) | lowest (fades) |

Shared by all three:
- The lesson screen: hold anywhere to stop.
- The grown-up check: hold the lock for 3 s.
- The Settings, Wi-Fi and Sound screens.

Phases 1–4 start once a layout is chosen.

## 1. Principles

1. **One product, one look.** Every screen uses the cream palette and the same components. The dark navy screens (pairing, Wi-Fi, power, toast) and the black or white ones (power off, pictures) move onto it. Night is the only other palette.
2. **Zoovi is the host.** The face is on screen whenever nothing else needs the space, and it reacts to what happens. Screens slide in from the face and return to it.
3. **One thing to do, said plainly.** A screen has at most one edge button, and it says what to do next.
4. **Built for the circle.** Text and rows take the width the circle allows at their height. Progress lives on the rim. Nothing is a rectangle squeezed into a circle.
5. **Never squeeze.** The floors (section 3) are never broken. When something doesn't fit, it moves to its own page, steps down the type ladder, or is cut at a word where the whole is one tap away.

## 2. The panel

The same panel as in the question rules: 2.76″ round IPS (ST7701S) at 6.84 px/mm, RGB565, 25 fps (one frame every 40 ms), one-finger touch (CST836U), and the UI loop at 20% of core 1. Redraw only what changed.

## 3. Floors

| | Floor |
|---|---|
| Text | **18 px**, everywhere on the device |
| Touch target | **56 px** on both sides |
| Text contrast | **4.5 : 1 after RGB565** |
| Stroke | **2 px** (icons draw at 2.5 px) |
| Text near the rim | every line stays inside the circle, 6 px clear |

Inactive text (dimmed choices, a disabled stepper button) may fall below the contrast floor. Cards that peek in from the sides on purpose may cross the rim.

## 4. Colour

Flat fills only: **no gradients, blur, glows or see-through tints**, because they band and smear in RGB565. Depth comes from a **solid lip**: the same shape 5 px lower (6 px under a home card) in a darker shade. Pressed, the surface drops 4 px onto its lip.

| Token | Hex | Use |
|---|---|---|
| screen | `#FFF6DF` | Background of every screen |
| surface | `#FFFFFF` | Cards, rows, buttons, bubbles, sheets |
| line | `#EADCB8` | 2 px outline of a white surface |
| lip | `#E2CD96` | The lip under a white surface |
| panel | `#F3E6C6` | Quiet fills: icon discs, hint buttons, tracks |
| ink | `#1F2B15` | All text and icons |
| ink-soft | `#655B42` | Values, hints, meta |
| action | `#A6CF08`, top line `#C3E14C` | What to press next; progress |
| select | `#FBE023` | Picked, New, the focused page dot |
| right | `#287624`, lip `#1A5418` | Right, done, the Continue card |
| sky | `#2E6E9E`, lip `#1F5279` | Curious Mode (cream text, 5.2 : 1). Replaces `#3E8FC9`, whose cream text was 3.3 : 1 |
| pink | `#F08AA0`, lip `#C9687E` | New chapter (ink text, 6.8 : 1) |
| wine | `#7A2430` | Problems and wrong: rings, icons and text only, **never a fill behind text** |
| dimmed | text `#B4AA8E` on `#FBF1D9` | Things that can't be used now |
| night | `#1F2B15` | Background for power off and sleep |
| night-panel | `#2C3A22` | Surfaces at night |
| night-soft | `#B4AA8E` | Secondary text at night (6.7 : 1) |

The lab's Colour page checks every text pair after RGB565. All pass, from 5.2 : 1 (cream on sky) to 14.5 : 1 (cream on night). **Colour is never the only signal:** every state also changes an icon, a word or a shape.

## 5. Type

The device ships 4-bit smoothed bitmap fonts at fixed sizes: **18 · 21 · 24 · 28 · 32 · 40 · 52 · 60 px**.

| Use | Family | Sizes |
|---|---|---|
| Big moments: pairing code, the heard number, "See you soon!" | Fredoka 600 | 40 · 52 · 60 |
| Screen titles, card titles | Fredoka 600 | 28 → 24 → 21 |
| Questions and choices | Fredoka 600 | see the question rules |
| Buttons, chips, rows, bubbles | Nunito 800 | 21 → 18 |
| Values, meta, hints | Nunito 700, ink-soft | 18 |

- **Titles** get 2 lines at most, then step down the ladder.
- **Sentence case** everywhere; no all-caps labels.
- **Glyphs:** ASCII, plus − × … ✓ and the fraction bar. Server titles arrive as ASCII: a chapter called "We the Travellers — II" must come as "We the Travellers - II". A backend rule.
- **About 14 font files:** Fredoka 600 at 8 sizes, Nunito 800 at 4, Nunito 700 at 2. The 60 px size holds digits and capitals only (for the pairing code).

## 6. Icons

27 glyphs on a 24-unit grid, with **2.5 px round strokes at every size**:

back, next, down, up, check, close, retry, plus, minus, gear, wifi (3 levels), wifi-off, battery (5 levels, with charging), bolt, mic, mic-off, sound, sound-off, power, star, book, curious, lock, person, update, offline, clock, moon, play, hand.

- **Sizes:** 24 px in rows, chips and buttons; 32 px on cards; 48 px as a screen's hero.
- **Colour:** ink by default; ink-soft beside a value; wine only for a problem; cream on green and sky.
- **Always with a word**, except back, close, plus and minus.
- **On the device:** drawn as lines and arcs with the smooth-shape renderer, not stored as bitmaps.

## 7. Words

**Two voices:**
- **Child voice** (most screens): Zoovi speaks in the first person. At most 12 words. Warm, never blaming: "Let's try again", not "Wrong".
- **Grown-up voice** (pairing, Wi-Fi, grown-up settings, problems a child can't fix): plain and direct. Say what happened, then the one thing to do.

**Rules:**
- **Never on screen:** a code, a reason number, a chip name, or an internal word (tutor, session, server, firmware).
- **Length:** a message fits 3 lines at 18 px, **at most 70 characters**. Text is sized, never cut by a buffer (today's toast cuts at 32 bytes).
- **Said aloud too:** a problem Zoovi can say, Zoovi also says. The screen is the backup, for children who can't read yet.
- **Buttons are verbs:** "Start", "Try again", "Turn off". Never "OK".

**Today's text → new text:**

| Now (firmware 0.7.4) | New |
|---|---|
| This tutor can't show questions yet *(cut to 32 characters)* | This lesson isn't ready for my screen yet. |
| That's all the talking for today *(cut)* | That's enough talking for today. Let's play tomorrow! |
| Something went wrong | Oops, that didn't work. Let's try again. |
| Timed out (reason %u) | I can't join that Wi-Fi. Check the password and try again. |
| C6 firmware can't switch power | I can't turn off right now. Hold the power button for 10 seconds. |
| Tap me to start | **Start**, on the edge button |
| The company name on the pairing screens | Zoovi |
| Version on the Log out card | Moves to Settings → About |

## 8. Motion (25 fps)

| Move | What | Frames | Redraws |
|---|---|---|---|
| Press | drops 5 px onto the lip and holds while touched | 1 down, 3 back | the element |
| Edge button turns ready | colour cut, then a spring up 14 px | 9 | the button |
| Arrive (bubble, card, chip) | grows from its anchor: 0.6 → 1.05 → 1 | 8 | the element |
| Leave (bubble) | fade and 24 px up | 6 | the bubble |
| Face ↔ home row | face shrinks to 0.44 and rises while the row rises 300 px | 8 | whole screen |
| Face ↔ question | face shrinks into the top while the question fades in | 8 | whole screen |
| Page up / down | the whole page slides, ease-out | 10 | whole screen |
| Row snap (home cards) | ease-out | 5 | the row band |
| Hold to end | the rim ring fills, a knob leads it | 38 (1.5 s) | the rim |
| Busy dots | bounce | every frame | the dots |

- **Three easings:** ease-out for arriving, ease-in-out for travelling, a spring for what the child made happen.
- **Things grow from where they come from:** a bubble from its tail (Zoovi), a card from its row, a page from the edge it enters by.
- **Nothing moves on a resting screen** except the face's own life (blinks) and a sign of waiting (busy dots, the listening ring). Two small exceptions, both on screens with nothing else to do: the power slider's knob nudges every 2 s, and night stars twinkle slowly.
- **Reduced motion:** every move becomes a cut; the face still blinks.
- **Today:** the question appears with no tween (instant swap), and the face ↔ row tween runs 300 ms. Both move to this table.
- The lab's Motion page loops each move at its real length; turn on 25 fps to see it stepped as the panel shows it.

## 9. Sound

Eight sounds from **one musical family, C major pentatonic** (C D E G A), so any two that overlap still sound good together, and Zoovi has a recognisable voice in sound too. All are a **soft mallet**: a sine plus a quiet octave, 3 ms attack, fast exponential decay. They are made on the device from tones, so they cost no flash.

| Sound | When | Notes |
|---|---|---|
| Tap | any button, card or row | E6, 35 ms |
| Open | a card opens a deeper level; page down | C6 then G6, 55 ms each |
| Back | back chip; page up | G6 then C6 |
| Ready | the edge button becomes pressable | A6, soft, 45 ms |
| Problem | just before Zoovi explains a problem | E5 then C5, rounder (triangle) |
| Celebrate | right answer, lesson done, paired | C6 E6 G6 C7 rising, 380 ms |
| Wake | Zoovi wakes up | glide C5 → G5, 260 ms |
| Sleep | Zoovi falls asleep; power off | glide G5 → C5, 320 ms, soft |

- **Volume** follows the setting, 6 dB under speech.
- **Never while Zoovi talks or listens:** a tap during speech is silent, so it never reaches the microphone.
- **Never alone:** a sound never carries meaning that isn't also on the screen or said.

## 10. Components

### 10.1 Edge button
- **Shape:** the full chord at y 399 (340 px wide, 81 px tall). The top is flat with 35 px corners; the bottom follows the rim 7 px inside it.
- **Label:** Nunito 800, 21 px, with an optional 22–24 px icon before it.
- **At most one per screen.**

| State | Look |
|---|---|
| Hint | panel, ink-soft, not pressable |
| Ready | action fill with a 3 px action-top line; springs up 14 px (9 frames) |
| Pressed | 7% darker; the label drops 3 px |
| Busy | action fill, three bouncing dots, not pressable |
| Done | right green, cream text |
| Not quite | white, wine text |
| Zoovi talking | panel with a sound wave, not pressable |
| Night | night-panel, cream text |

**Used by:** questions; Ready ("Start"); the question page ("See the choices"); read-aloud ("Start reading", "Done"); server buttons ("Skip"); Wi-Fi ("Join"); problems ("Try again"); the power menu ("Cancel").

### 10.2 Home cards
- **Card:** 320 × 176 px, 36 px corners, centred at y 274.
- **Depth:** a 6 px lip in the card's own darker shade, plus a 3 px lighter line along its top edge (green `#3C8C33`, sky `#4A86B4`, pink `#F6A9BA`).
- **Art:** the card's icon drawn large (132 px) and faint in the bottom-right corner, cut off by the card. Its tone is one step off the card colour (`#2F7F2A` on green, `#3576A6` on sky, `#F39AAD` on pink, `#F3E6C6` on white). It is decoration, never text, so it has no contrast floor.
- **Neighbours:** 344 px away, so about 50 px of each peeks at the rim.
- **Inside:**
  - a kicker: icon plus Nunito 800, 18 px
  - a title: Fredoka 600, 28 → 24 → 21, 2 lines at most
  - **Continue** adds its progress: one line of title, then 5 short bars (select yellow for parts done) and "Part 3 of 5"
  - **Past lessons** have the day as the kicker and the subject as a meta line
- **Kinds:** Continue is green, Curious Mode sky, New chapter pink, and past lessons and Settings white. The colour carries the kind; the kicker says it.
- **Where you are:** dots on an arc at the bottom rim (radius 206 px), running left to right like the row. The focused dot is a 14 px ink dot; the others are 9 px. Settings, the first card, is a small gear instead of a dot.
- **Zoovi** stays at 0.44 size, centred at y 108, blinking and looking down at the card in focus.

### 10.3 Back chip and chapter cards
- **Back chip:** a white pill, 56 px tall, centred at y 62, as wide as its label. It is at most as wide as the chord allows at its top, less 20 px each side. A 24 px back arrow, then the label in Nunito 800, 21 px.
- **Label:** the name of the level it goes back to ("Maths Mela", "Settings"). A long name is cut at a word, keeping at least the first word. It never gets smaller than 21 px.
- **Swipe:** a swipe down from the top 120 px does the same thing.
- **Chapter cards** are white, with the book drawn large and faint in the corner:
  - kicker "Chapter 4", then the title (Fredoka 28 → 21, 2 lines)
  - one state chip inside the card: **New** (select fill), **Part 3 of 5** (outlined), or **✓ Done** (green text). Nunito 800, 18 px, 32 px tall. Chips are labels, not buttons.
  - the arc dots count chapters, with no gear

### 10.4 List rows
- **Row:** white, 64 px tall, with 32 px corners. Its width is what the circle allows at its top and bottom edges, less 16 px each side. 10 px gap between rows; the first row is centred at y 136, under the back chip.
- **Inside:**
  - a 40 px icon disc (panel)
  - the label: Nunito 800, 21 → 18, one line
  - the value: Nunito 700, 18 px, ink-soft
  - a 20 px chevron, or a lock when a grown-up check comes first
- **Four rows at once.** A longer list scrolls by drag. The right rim shows where you are: an 8 px track at radius 226 px, with the visible part in green.
- **A problem row** (Log out) has a wine label.

### 10.5 Zoovi says (replaces the toast)
- **Where:** at the top, from y 58, centred. A long message may sit up to 24 px lower, where the circle is wider. Over the full face, a tail points down at Zoovi. Over the home row, the bubble takes the small face's place and has no tail.
- **Shape:** body and tail are **one outline**: 30 px corners, and a tail curving out to a 30 × 14 px point. A 2 px line and a 5 px lip run under both. A problem gets a 3 px wine line.
- **Arrival:** it grows from the tail's tip (0.6 → 1.05 → 1, 8 frames), so it reads as coming from Zoovi.
- **No buttons in a bubble.** A problem a child or grown-up must act on gets its own screen (Phase 3).
- **Inside:**
  - a 40 px disc: info is a speaker on panel; done is ✓ on green; a problem is ✕ in a wine ring
  - the text: Nunito 800, 21 → 18, up to 3 lines (70 characters)
- **Width:** what the circle allows 20 px inside the bubble's top and bottom, less 20 px each side.
- **Timing:** on screen for 1.5 s plus 60 ms a character, between 2.5 s and 7 s. A tap dismisses it, and a new message replaces the old one.
- **Never covers an edge button or a question.** During a question, a message waits until the question closes, unless it stops the lesson.

### 10.6 Progress
| Kind | Look |
|---|---|
| **Hold to end** | A 12 px action ring on a panel track at radius 232 px, filling clockwise from the top over 1.5 s. A 20 px white knob with an action ring leads it. Letting go early drains it back (5 frames). "Keep holding to stop." appears after 0.3 s. Replaces the closing eyelids as the only signal. |
| **Time left** (pairing code) | An 8 px green ring at radius 226 px, emptying clockwise. The words give the time too. |
| **Amount done** (update) | A 12 px arc at the bottom, radius 210 px, filling left to right, with the % under it. |
| **Lesson steps** | 5 short arcs on the left rim (radius 226 px, 8 px). Done is green, the current step action, the rest line. |
| **Waiting** | Bouncing dots in the edge button, or Zoovi's thinking face. **Never a spinner.** After 8 s, words appear ("Still working on it…"). |

### 10.7 Stepper (volume)
- **Buttons:** 72 px white discs with a lip, at x 96 and 384, y 290. At the end of the range a button dims and stops being a target.
- **Meter:** 10 bars rising from 16 to 52 px, green up to the value. The value sits above it in Fredoka 40; "Off" at 0.
- **Feedback:** each press plays the tap sound at the new volume. The side volume buttons move the same stepper and show it for 2 s.
- **Replaces** "left half of the card lowers, right half raises", which a child can't see.

### 10.8 Status strip
- **Shape:** a panel pill, 36 px tall, centred at y 46, as wide as its items (the circle is 238 px wide there). Icons are 24 px, text Nunito 800 18 px. At most two items.
- **Always shown** on the home row and in Settings: battery and Wi-Fi, in ink-soft.
- **Shown anywhere but a question, only when it matters:**
  - battery under 15%: wine, with the %
  - charging: a green bolt, for 3 s after plugging in
  - offline: wine, until connected
  - mic off: wine, while muted
- **Replaces** the red battery pill. Tapping the strip does nothing.

### 10.9 Night
- **Colours:** night background, night-panel surfaces, cream text, night-soft for secondary text, lime for the one action.
- **Power menu:** "Turn Zoovi off?", a slide-to-turn-off track (330 × 72 px, 60 px knob) and "Cancel" on a night edge button. The knob nudges 26 px right every 2 s to show it slides. The slide needs 80% of the track; letting go springs it back.
- **Forget account:** the same slide, with the consequence said in one line.
- **Goodbye:** a lime moon, a few slow-twinkling stars (night-soft dots) and "See you soon!" for 1.5 s, then off.
- **Asleep:** Zoovi's closed eyes and a drifting "z" (drawn, not text) in a dim tone (`#3A4A2E`) at 30% backlight, then the backlight goes off.

## 10.10 On the device: how the planets and the trail are drawn

Checked against the firmware's measured budget (`gened-firmware/docs/BUDGET.md`, 2026-12-16):
- 25 fps, so 40 ms per frame. The UI loop's cap is 20% of core 1 (about 8 ms per frame), and core 1 must keep at least 20% idle.
- Core 1 is about 13% busy when Zoovi is silent, the only time these screens show. It is 46% busy while Zoovi talks.
- A full redraw takes about 12 ms (the prototype's host timing, not a board measurement). The face takes about 8 ms per frame while talking.
- About 31 MB of PSRAM is free; flash is tight (21% of the 3 MB app slot free).
- Heavy PSRAM traffic during scan-out once made the picture slide sideways.

| Moment | How the device draws it | Estimate per frame |
|---|---|---|
| Planets at rest | Each planet is drawn **once**, from code (no flash), into PSRAM as RGB565 with 4-bit alpha, at 8 sizes: about 0.5 MB for three planets. Names are drawn on top with the smooth fonts. | nothing while still |
| Orbit turn (13 frames) | Copy the pre-drawn background for the orbit band (y 60–370), then blend three planet pictures at their size step. | about 4–7 ms |
| Moons swing once (15 frames) | Small regions only. | under 1 ms |
| Iris into a subject (8 frames) | Filled circle spans in the subject's colour. | about 2–3 ms |
| Trail at rest | The whole strip (ground wash, road, doodles) is drawn **once per subject** into PSRAM: about 1.2 MB for 18 chapters. | nothing while still |
| Trail slide or drag (9 frames) | Copy a 480 × 200 window of the strip; blend the stones at their size step; redraw only the trail band. | about 2–4 ms |
| Focused title, ring, chips | Small regions, redrawn when the focus changes. | under 2 ms |
| Backgrounds with gradients | Drawn once per screen with a 4 × 4 ordered dither. | once |

**Rules this sets:**
- **Draw once, then copy.** Anything with gradients, shading or many shapes is pre-drawn into PSRAM, never drawn live.
- **Redraw only the band that moves.**
- **Scale through pre-made steps.** Never scale a picture every frame until the hardware scaler (PPA) is in use.
- **Nothing moves at rest.** No looping moons or twinkling stars.
- Navigation animations may briefly use more than the UI's 20% (at most 0.5 s), and **only while Zoovi is silent**.

**To measure on a board before building on it:** `perf` during an orbit turn and a trail slide. Targets: no more than 12 ms of drawing per frame, core 1 at least 20% idle, and no sideways slide of the picture.

## 11. Checking a change

1. Open `docs/device-lab.html` and look at the changed component in **Browser**, **25 fps** and **Device pixels** (point at the screen for the 4× magnifier).
2. The notes panel audits the screen on show. `auditAll()` in the console audits every component × state: text ≥ 18 px, targets ≥ 56 px, contrast ≥ 4.5 : 1 after RGB565, nothing cut by the rim, and text that fits.
3. **Last check:** 180 screens audited (including both rounds of the Zoovi theme) (Phase 0 parts, three layouts, six looks, three navigation ideas and the Zoovi theme), all pass. Text on a gradient is checked against the gradient's worst stop.

## 12. For the firmware (later, in the implementation docs)

Phase 0 needs, on top of the question rules' list (4-bit fonts, smooth shapes, the palette):
- an icon module (lines and arcs on the smooth-shape renderer)
- a tone player for the eight sounds (two oscillators and an envelope each), muted while audio plays or the mic listens
- a shared tween module (three easings, frame counts)
- **Zoovi says** with no fixed buffer, replacing the toast and the battery badge
- the status strip
- the night palette

For the planets and the trail (section 10.10):
- a sprite cache in PSRAM (RGB565 + 4-bit alpha, several size steps, drawn from code at first use)
- band-limited redraw for the orbit and trail bands
- a pre-drawn trail strip per subject
- the iris transition
- **later, optionally:** the P4's PPA hardware scaler and blender, which would make size steps and zooms almost free

These are listed here, not built.
