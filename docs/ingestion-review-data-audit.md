# Lesson review: what the real data can show today

Phase B data audit, 15 Dec 2026. Two real chapters on the local stack:

| Chapter | State | Has `/release` |
|---|---|---|
| Santoor Ch 5 "The Old Stag" | waiting for question approval | No (404) |
| Our Wondrous World Ch 9 "Rhythms of Nature" | live | Yes |

**Bottom line:** the release payload carries a real, reviewable lesson: steps in order, each with its textbook pages and text, key ideas, questions with answers, pictures, and learning outcomes. A full-screen review can show it honestly. There are two blockers:
1. A chapter waiting for review has no release yet.
2. The data contains content errors that the review must let the partner fix.

## What exists (Rhythms of Nature)

| Need in the review | Source today | Status |
|---|---|---|
| Steps in teaching order | `chapter_plan.node_ids` → `lesson_node` | **Yes.** 16 steps. |
| Step title, minutes | `lesson_node.title`, `est_minutes` | **Yes.** Total 165 min. |
| Step kind (teach / practise / check) | `lesson_node.type` | **Not useful:** all 16 are "teach". |
| Textbook pages and text per step | `primary_section_version_id` → `source_section.page_start/end`, `chunks[].text/page/bbox` | **Yes.** Exact boxes too, so page highlights are possible. |
| What students learn | `component_ids` → `component.title`, `definition` | **Yes.** 29 key ideas. |
| Questions as students see them, with answers | `check_item_ids` / `activity_item_ids` → `item.prompt`, `options`, `rule` | **Yes.** 142 questions: 65 multiple choice, 28 matching, 27 open, 7 ordering, 5 sorting, 5 activities, 3 fill-in, 2 number. |
| Pictures | `visual_targets` ("node/teach:p8:1", "figure/p9:1") → `GET /v1/visuals/candidates` (`target_key`, `caption`, `image_url`) | **Yes.** 19 accepted (10 drawn with captions, 9 textbook crops). |
| Learning outcomes, official wording | `chapter_plan.lo_codes` + `GET /learning-outcomes` | **Yes.** 7 outcomes. |
| Outcome coverage per step | `component.lo_codes` | **Yes.** |
| Coverage level | `chapter_plan.lo_coverage` | **Not useful:** every outcome is "partial". |
| Device fit per question | `/bank` `question.device[profile]` | **Partly.** Different IDs from the release items; joins only by question text (113 of 142). |
| Teaching script (what the tutor says) | — | **Doesn't exist.** The tutor teaches live from the textbook text and key ideas. "Teaching material" = the book text + key ideas + pictures. |
| Common mistakes | `misconception` proposals | **None** in this release. |
| Live vs draft | `release.state`, `live` | Only one version exists here. Compare needs W2 revisions. |

**Speed:** `/release` took 3.3 s for 1.25 MB in the live test, and 6.5–8 s earlier. `/bank` 0.6 s, `/device-review` 0.55 s, visuals 0.2 s.

## Problems the review must surface or the backend must fix

1. **No lesson before approval.** "The Old Stag" (in review) returns 404 for `/release`. Today the lesson is built only after "Approve & build". W2's review needs the prepared lesson before approval. **Backend blocker** for reviewing chapters before publish.
2. **The wrong chapter is in a live lesson.**
   - Steps 1–2 of "Rhythms of Nature" (18 min, 19 questions) are built from pages 2–3: the teacher's "How to Facilitate" note for **Chapter 10**.
   - Those questions ask students about "Kashmir vs Kerala winters" and plant growth trends.
   - This is what a review exists to catch. The partner must be able to remove a step (Phase D, `PATCH /draft` remove).
3. **Sections include non-lesson pages:** "Unit 5: About the Unit", "Note to the Teacher", "Chapter 10…". The page range or the section classification needs fixing on the backend.
4. **Some questions are malformed:**
   - a number question whose prompt is a list of themes (answer "6")
   - a multiple-choice question with no correct option marked

   Partner "Edit" / "Ask Zoovi to redo" covers these. The backend's checks should catch them too.
5. **Picture keys run past the chapter's pages** (p17, p18, p19 for a chapter on PDF pages 1–16). Either the numbering differs or pictures come from outside the chapter. Worth checking.
6. **Device fit isn't on the lesson's questions.** Ask the backend to put `device[profile]` on release items (or the W2 review payload) instead of joining by text.
7. **Payload size and speed.** Embeddings are shipped to the browser (most of the 1.25 MB). Drop them from the review payload and aim for under 1 s.

## What this means for the review screen
- **Show:**
  - steps in order with minutes and pages
  - what students learn (key ideas)
  - the book's text for each step
  - pictures with captions
  - questions as students see them, with the answer one tap away
  - outcomes in official wording
  - the Device / Web switch (device fit from the bank join until the backend adds it)
- **Don't show** step kinds or the coverage level; they carry no information today.
- **Group steps under the book's own headings** (the part before ":" in the section title). That makes stray content, like the "Chapter 10" group, visible at a glance.
- **The review only works for live chapters until problem 1 is fixed.** The sketch uses "Rhythms of Nature".

## Test data
**Not saved yet.** The trimmed payload (no account IDs, embeddings or image links; about 140 KB) was built in the browser, but the tool can't write it to disk in one piece, and the tab is now closed. In Phase C it gets re-captured straight into `src/test/fixtures/` with a small script run against the local backend. The sketch embeds a hand-trimmed copy of the same content.

Also found: the 16 steps use 110 of the release's 142 questions. The other 32 aren't attached to any step; ask the backend whether students ever see them.
