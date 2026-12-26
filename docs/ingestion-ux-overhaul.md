# Ingestion flow overhaul: "From PDF to lesson, in plain sight" (UX layer for W2)

## Context

Partners turn a textbook chapter (PDF) into a Zoovi lesson for students. The current partner UI was built for the older review policy (per-item acceptance per ADR 0047, partner-made concept matching, outcome checks, separate picture and device approvals). That gives 12 modal surfaces, 4 status vocabularies, 3 brand names ("GenEd", "Zoovi", "Core"), and no view of the lesson as a whole.

A colleague's **Phase 1 W2 workflow** (`phase1-w2.html`) and **W2 technical design** (`phase1-w2-architecture.html`), both dated 14 Dec 2026 and up for approval, already redefine the *process*:
- **Partner touchpoints (stages 01, 08, 09, 10):** select the chapter, review the journey (2–3 min), approve once, revise later.
- **GenEd owns stages 02–07:** reading, outcome mapping, planning, generating, visuals, and verify-and-repair, including all recovery.
- **No routine item acceptance, partner reconciliation or separate visual approvals.**
- **Optional corrections** (edit, add, remove, replace, reorder, regenerate) create child revisions and recheck only the affected work.
- **One approval** seals and publishes the exact reviewed revision.
- **Statuses:** Preparing → Ready for review → Published, plus "Taking longer than expected".
- **Prep target:** ≤ 5 min. **Schema:** only one new table, `chapter_revisions`.

**This plan is the UX/UI layer on top of W2.** It doesn't change W2's process or architecture. It specifies the screens, words and interactions, and lists the *extra* data the backend must expose so a **non-technical reviewer** can see and trust the full lesson plan.

**Decided with the user:**
- Uploaders and reviewers are separate people.
- Reviewers can edit directly *and* ask Zoovi to redo with a plain note.
- Deliverable: this plan plus a published shareable doc for the backend team.

---

## Part A: Flaws in the current flow

Each flaw is tagged **[W2 fixes]** when the W2 process change removes it, or **[UX]** when it needs this plan.

### A1. Language and mental model
1. **[UX] One object has many names.** It's called "Curriculum", "Registry Ingestion", "Subjects" (page and nav), "chapter", "ingestion" and "run". The unit inside it is "step", "lesson step", "part", "section" or "part of the chapter". The target is "Goals", "objectives", "obligations" or "outcomes".
2. **[W2 fixes] "Questions" also means questions *to* the partner.** "Answer questions" opens concept matching.
3. **[UX] Three brands.** "GenEd prepares a new release", "Zoovi redraws them", "Core's checks blocked this release" (`SourceReleaseModal.tsx:284`).
4. **[UX] Jargon reaches users.**
   - Pipeline terms: "Registry Ingestion", "AI / Automatic" badges, "N AI requests so far", "Did not pass the server's checks", "Technical details for GenEd" (raw `VIOLATION` codes).
   - Review terms: "Thinking level", "families", "Strong/Ordinary evidence", "question slots", "spares", "on hold / not planned".
5. **[UX] Raw codes shown as labels.**
   - LO codes as primary labels (`OutcomesCorrectionModal.tsx:95`).
   - Strand codes like `New: fractions_decimals`.
   - "Review device questions for {section_key}" (`DeviceFit.tsx:402`).
   - Figure-role codes in the report.
6. **[W2 fixes + UX] Four state vocabularies.**
   - partner_state: Working, Needs you, Ready to publish, Live, GenEd problem, plus a client-made "Stopped".
   - Raw state: admin sees `ready`, which can mean partner "Working".
   - Release state: staging, blocked, ready, published, abandoned.
   - About 20 `outcome.next_step` values.
7. **[W2 fixes] "Approve & build" isn't the publish step.** Publishing happens later, in another modal.

### A2. Structure, navigation and dead ends
8. **[W2 fixes + UX] 12 modals chained close-one-open-next.**
   - Release → Review is one-way.
   - "Review pictures" opens the whole Release modal.
   - Corrections can't be reached from inside review.
9. **[UX] Review rail ordered by status, not lesson order.** Steps also open by themselves after 1.4 s.
10. **[W2 fixes + UX] Dead ends.**
    - A rejected release part removes Publish ("until GenEd prepares a new release").
    - A blocked release says "Run the chapter again" with no button.
    - "GenEd problem" has no ETA or contact.
    - "No learning outcomes for X" blocks upload.
    - A live chapter can't reopen what was published.
    - "An admin confirms these links", but admin has no screen for it.
11. **[UX] The report's "What to do next"** has a button for only 4 of 13 actions. A hidden-action chapter falls through to "Ready to publish" (`SourceReportModal.tsx:156-164`).
12. **[UX] "Upload again" creates a new source** instead of a new revision (`PartnerAdmin.tsx:98-101`).
13. **[UX] No empty states** for an empty list or a filter with no results.
14. **[UX] Nav.** "Subjects" lists chapters. The only badge (Analytics) counts enrollments. Nothing signals chapters waiting on you.

### A3. Transparency (the core gap)
15. **[UX] No whole-lesson view.** There's no screen showing sections → steps → teaching, questions, activities, visuals and outcome links in teaching order. Teaching content and tutor behaviour can't be inspected at all.
16. **[UX] Sources are hidden.** `meta.source_basis`, `quotes`, `computation` and `figure_id` are never rendered. Chapter text appears only for textbook rewrites (`forms.tsx:424-433`).
17. **[UX] Reasoning is hidden.** Question→goal links, why ideas are held or not planned, dropped items and coverage live behind toggles or nowhere. `BankReviewGroups.tsx` is dead code.
18. **[UX] Key explanations sit only in `title` tooltips**, which don't work on touch or keyboard.

### A4. Feedback, undo and errors
19. **[UX] No undo** for un-reject, un-accept, bulk "Accept all", "Remove", or "Leave pages out". "Keep app-only" is lost on reload.
20. **[W2 fixes] Edits silently void an approval.** After approving, the modal closes, so the confirmation is never seen.
21. **[UX] Silent failures.**
    - A half-failed review load looks like a textbook-only chapter.
    - A failed autosave shows "Saving…" forever.
    - Encrypted PDFs fail to the console only.
    - 422s aren't tied to their field.
    - Picture fetch errors are swallowed.
22. **[UX] Upload.**
    - No progress bar for files up to 50 MB.
    - X stays active mid-upload.
    - No success toast.
    - Grade or subject changes silently clear outcomes.
    - The preview can't scroll and is hidden on mobile.
    - The uploader must hand-pick outcomes and a strand code, though W2 says GenEd maps outcomes.
23. **[W2 fixes + UX] Progress lies.**
    - Weighted row percent and unweighted phase ring disagree.
    - A queued chapter shows the previous run at 100%.
    - A running chapter can show 100%.
24. **[W2 fixes + UX] Polling is heavy.** The whole list is re-read every 4 s, 3 fetches fire on mount, and visuals are polled across all chapters.
25. **[W2 fixes] The device layer is loud but non-blocking.**

### A5. Accessibility
26. **[UX] Dialog behaviour.** Upload and the PDF viewer have no dialog role, Esc or focus trap. Chapter and Outcomes correction are hand-rolled.
27. **[UX] Review can lose work.** It closes on Esc and loses a half-typed question.
28. **[UX] Upload controls.** The drop zone can't be reached by keyboard. Labels aren't linked to their controls. There's no `aria-invalid`.
29. **[UX] Unreadable text.** 9–10 px uppercase labels at 30–45% opacity.

### A6. Admin
30. **[UX] Two "Ingestions" screens on one path,** with a silent fallback between them.
31. **[UX] Admin is read-only.** No drill-in, no partner status, no audit, no screen for GenEd-owned recovery.

---

## Part B: Design principles, vocabulary and status

### Principles
1. **One word per thing** in partner, reviewer and admin UI.
2. **Show your work.** Every item shows its textbook page and quote, plus *why it's there*, in one plain sentence.
3. **The lesson is the screen.** Review means reading the lesson in teaching order; status is a filter, never the layout.
4. **No mandatory technical decisions** (from W2). Corrections are optional, in place, and never in a modal chain.
5. **Always a next step and an owner.** Every state says who acts and what happens next.
6. **Nothing is lost.** Each edit is a new revision (W2). Undo means returning to the previous revision. The live version keeps running while a draft is reviewed.
7. **Pages, not modals.** Each chapter has its own URL, so it can be deep-linked, shared and reloaded safely.

### B1. Vocabulary (UI word ↔ W2 term)

| UI word | W2 / code term | Replaces in today's UI |
|---|---|---|
| **Book** | book | — |
| **Chapter** | source, chapter revision | Curriculum, Subjects, ingestion |
| **Section** (as printed in the book) | section | part |
| **Step** | node | lesson step, part |
| **Key idea** | concept / component | concept |
| **Learning outcome** (official wording, verbatim) | curriculum registry outcome | LO code, obligation, objective, goal |
| **Practice / Check questions** | bank items, checks | family, tier, slot, spares |
| **Activity** | activity | — |
| **Pictures** | visuals (device and web renditions) | figures, redraws |
| **Zoovi** (the AI) | pipeline, models | Core, server, run |
| **GenEd team** (people) | GenEd operations | GenEd problem, admin |
| **Draft** / **Live version** | draft_revision / live_revision | release, batch, proposal |
| **Publish to students** | approve exact revision + publish | Approve & build, release |

**Banned in UI copy** (enforced by a vitest): run, ingestion, registry, pipeline, proposal, artifact, family, obligation, slot, tier, node, Core, snake_case, raw codes. Outcome codes appear only in a secondary "Code" tooltip.

### B2. Statuses (map onto W2 `GET /v1/sources/{id}` stage, readiness and actions)

| UI status | W2 source | Shown as |
|---|---|---|
| Uploading | client | "Uploading 34%" |
| **Preparing** | preparing | "Zoovi is planning step 3 of 7 · 62%". Progress comes from completed required work (W2), capped below 100. |
| **Taking longer than expected** | repairing / internal recovery | "The GenEd team is on it. You don't need to do anything. We'll notify you." |
| Paused | stopped | "Paused · Resume", reusing finished work |
| Needs a new copy | source-mistake action | e.g. "Pages 9–12 are unreadable — upload a clearer copy". The only uploader action. |
| **Ready for review** | ready for review | "Ready for review · Priya" |
| Checking your changes | child revision preparing | "Rechecking 2 things you changed · ~1 min" |
| **Published** | published | "Live · version 3 · published 3 Dec by Priya" |
| Live + draft | live_revision + draft_revision | "Live · draft with changes in review" |

---

## Part C: The experience

### C0. Portal structure
- **Inbox** (new home for the chapter work): role-aware "waiting for you" items, with a nav badge.
  - Reviewer: "Ch 4 Fractions is ready for review".
  - Uploader: "Ch 6 needs a clearer copy".
  - Both: "Your changes to Ch 2 are rechecked".
- **Books**: a shelf of book cards. A book page lists its chapters in order, each with a status pill. Replaces "Subjects".
- **Upload**: global button, uploader role.
- Analytics, Students and Enrollments are unchanged.

### C1. Select chapter (uploader, W2 stage 01): a 3-step page, not a modal
1. **Which book?** Pick from "Books you've added", or "New book". Title, publisher and edition are asked once per book. Board comes from the profile. Grade and subject identify the curriculum files (W2).
2. **Add the PDF.**
   - Resumable upload with real progress. It continues in a corner tray if the user navigates away.
   - **Page picker:** a thumbnail strip. Tap the first and last page and the range is highlighted.
   - *(Extra ask, D-X1)* A quick scan pre-marks the detected chapter range, answer or solution pages to skip, and unreadable pages, each with a label the uploader can toggle.
   - Identical uploads reuse compatible work (W2): "We've seen this PDF before — reusing earlier work".
3. **Check and send.**
   - Chapter number and title, prefilled where detected.
   - **No outcome or strand picking.** GenEd maps outcomes (W2 stage 03); the reviewer can correct them later.
   - **Choose a reviewer** *(extra ask, D-X4)*.
   - "Send to Zoovi" makes one call, which wraps register and start with an Idempotency-Key, so double-clicks are safe (W2).
   - Toast with "Track it" and "Upload another chapter".
- **Errors:** inline per field, 422s mapped to their fields, and a friendly message plus fix for encrypted or unreadable PDFs.
- **"Upload a corrected copy"** on an existing chapter replaces its pages in a **new revision** of the same chapter (W2 "Replace pages"). It never creates a duplicate.

### C2. Preparing (W2 stages 02–07, GenEd-owned)
- **Chapter page:**
  - One plain sentence.
  - One honest progress bar based on completed work.
  - Four phases: Reading the chapter → Matching the curriculum → Building the lesson → Final checks. These map to W2 stages 02 / 03 / 04–06 / 07.
- **"Found so far" feed** (from W2's readiness counts): sections read, key ideas found, steps planned, questions checked. Each can be previewed.
- **"Taking longer than expected"** says plainly that the partner needn't do anything. No error UI, no buttons.
- **Pause / Resume.** Stop cancels only this draft's preparation (W2).
- **Notifications** when ready for review or when a new copy is needed. Email is an *extra ask, D-X5*; W2 defers the outbox.
- Internal stage detail (timings, cost, retries) is admin-only.

### C3. Review the journey: the Lesson Map (reviewer, W2 stage 08), the transparency centrepiece

A document-like page that reads top to bottom like a teacher's guide, in teaching order. A clean chapter can be skimmed in 2–3 minutes (W2 target).

**Header:**
- Chapter title, plus "Live version 2 · this draft is version 3".
- Five numbers: sections, steps, key ideas, questions (device / web), pictures.
- **Outcome coverage strip:** each mapped official outcome, in its exact wording, as a chip. Green means taught and checked, amber taught only, grey not found in these pages (W2: "show partial coverage honestly"). Clicking a chip highlights the steps that cover it.
- **"Ideas that support the chapter"** lists concepts with no outcome link, kept as supporting (W2), so the reviewer can see nothing was forced.

**Left: outline.** Textbook sections, expandable, with the steps inside in order. Clicking one jumps to it.

**Centre: one card per step.**
- **What the student learns:** key ideas in plain words, each with its textbook page.
- **Why it's here:** the official outcome(s) it serves, "Builds on step 2", and a "Why?" line (`rationale`).
- **How it's taught:** the teaching flow (teach → practise → check), the opening explanation and example, the pictures used, and the activities.
  - **Common mistakes:** what Zoovi watches for and how it helps.
  - **When the student moves on:** the completion condition in plain words, e.g. "Answers 2 checks correctly without help".
- **Questions:** previewed as the learner sees them. A **Device / Web toggle** shows both previews (W2), and each question is labelled "Works on Zoovi device" or "App only".
- **Used elsewhere:** shared questions show "Also used in step 5", so the reviewer knows an edit affects both (W2: shared edit previews every use).

**Right: the textbook page.** The PDF page that is the source of the hovered item, with its **quoted lines highlighted**. Every idea, teaching portion and question shows exactly where it came from.

**Bottom: "What isn't in the lesson, and why":**
- skipped pages
- printed exercises not reused, with the reason in plain words
- outcomes not found in these pages
- *(Open question for the backend team)* whether withheld or replaced items are summarised for the partner. W2 keeps them internal; recommendation: count only, "GenEd replaced 3 questions that failed checks".

**Compare with the live version:** a toggle marks added, changed and removed items in the margin (W2 stage 10, compare).

**Export (extra ask, D-X6):** download as a teacher's guide PDF.

### C4. Optional corrections (in place, W2 stage 08)
Every item in the map has a small **"Change"** menu. It's optional and never required to publish.
- **Edit myself:** an inline editor with the source page beside it. For questions, a form with a live learner preview, **without Esc-to-close**.
- **Ask Zoovi to redo:** a note field plus quick chips ("Too hard", "Answer is wrong", "Use local examples", "Not in this chapter"). W2 calls this "regenerate".
- **Replace picture** · **Remove** · **Add a question / activity** (to this step) · **Move** (reorder steps within a section).
- **Correct the outcomes:** on the coverage strip, "Change outcomes" opens a side panel listing the registry outcomes for this grade and subject, in official wording, with checkboxes. W2: "correct registry selections".
- **Scope** follows W2's chapter / section / step level. A shared item asks: "Change everywhere it's used (2 steps), or just here?"

**After any change:**
- The item shows "Rechecking…" and the chapter status becomes "Checking your changes". Only the affected work is redone (W2).
- When the recheck finishes, changed items are marked **"Changed — have a look"**.
- **Undo** reverts to the parent revision. A **History** drawer lists every revision with actor and time, and offers "Go back to this version" (restores into a draft).
- **Concurrency:** if someone else changed the draft (If-Match 409), the message reads "Priya just changed this step — showing the latest" and the edit is preserved for re-apply.

**Comments (extra ask, D-X4):** a note on any item for a colleague or the uploader.

### C5. Approve and publish (W2 stage 09)
- **One primary button, "Publish to students".** It's enabled when the draft is ready for review and no changes are still rechecking.
- **Confirmation sheet:**
  - what students get (sections, steps, questions, estimated time)
  - "What changes for students" vs live (diff counts)
  - who it reaches *(extra ask)*
  - "Students in the middle of this chapter keep their current version until they finish" (W2 pinned sessions)
- **If the draft changed** since the reviewer loaded it (stale hash → 409), say so, show the revised items, and ask again (W2).
- **Success page:** "Preview as a student" *(extra ask, D-X7)* and "Back to book".
- No automatic publication on delay (W2 Phase 1).

### C6. Learn and revise (W2 stage 10)
- **"Make changes"** on a live chapter starts a draft. Students stay on the live version.
- **"Compare"** and **"Restore an earlier version into a draft"** come from History.
- The same review and one approval follow.

### C7. GenEd team console (admin)
- **Chapters:** replaces both "Ingestions" views. Same statuses plus internal detail: stage, critical-path timing against the 5-minute target, spend, retries, withheld items and reasons. It drills into the same Lesson Map read-only, with an internal drawer.
- **Recovery queue:** chapters "Taking longer than expected", exhausted repair budgets, and proposed cross-chapter concept links to confirm (W2: GenEd confirmation). Actions go through W2's scoped, audited edit APIs.
- **Audit:** the revision history with actors.

### C8. Visual direction (per CLAUDE.md): "annotated textbook"
- **Palette and type:** warm paper background with faint grain, and an ink-green accent in the existing `#1D6315` family. Serif display (Fraunces or Source Serif 4) for book, section and step titles. Atkinson Hyperlegible for body text, for readability.
- **Source column:** looks like a real page, with highlighter-yellow quote marks. "Why?" notes appear as margin annotations, and steps hang off a vertical "spine" line in teaching order.
- **Status:** colour plus icon plus word, never colour alone.
- **Sizes:** body ≥ 14 px and labels ≥ 12 px at AA contrast.
- **Motion:** only for meaning (a recheck finishing, the outline dot filling, the page highlight sweeping in).

---

## Part D: Backend requirements

### D-W2. Already in the W2 design; the UI depends on exactly these
- `POST /v1/sources` and `POST /v1/sources/{id}/ingestions` behind one action, with an **Idempotency-Key**, returning `{run_id, revision_id, status_url}`.
- `GET /v1/sources/{id}` → `{sequence, live_revision, draft_revision, stage, readiness (checked counts), actions}`.
  - `sequence` is monotonic; the UI drops stale responses.
  - Progress comes from completed required work.
  - Poll with backoff and stop on terminal status.
- **Versioned review payload:** sections in order with expandable node content, visuals, checks, activities, outcome links, device and web previews, and coverage.
- `PATCH /v1/sources/{id}/draft` with If-Match + resource ID + operation + value → `202 {revision_id, affected}`.
  - Operations: edit, add, remove, replace, reorder, regenerate, restore.
  - Scope: chapter, section or node.
  - A shared edit previews every use; a local edit forks.
- `POST /v1/sources/{id}/release/publish` with Idempotency-Key + `revision_id` + `artifact_hash` → `{published_version}`, or 409 if the draft changed.
- Statuses: draft → preparing ↔ repairing → ready for review → published. Stop and resume reuse verified outputs.

### D-X. Extra asks from the UX overhaul (each needs backend sign-off; marked where it goes beyond W2's "one new table")

**D-X0. Review payload fields needed for transparency.** No new table: these fields live in the revision manifest or on existing records.

Every learner-facing item (key idea, teaching portion, question, activity, picture, common mistake, completion condition) carries:
- `source: {pages[], quotes:[{page, text, box?}]}`. W2's reader already returns blocks with page and box; planner and author already return source refs.
- `rationale`: one teacher-readable sentence on why the item exists, ≤ 25 words, no jargon. Generated by the planner or author under a style guide and validated against banned terms.
- `outcome_refs` with **official wording** (never codes only), `builds_on`, `used_in[]` (for shared items), `delivery: {device: bool, web: bool, reason_text}`.
- `made_by: zoovi | <user>`, `revision_id`, `changed_in_this_draft: bool`.

Chapter level:
- `coverage: [{outcome_ref, wording, state: checked|taught|not_found, node_ids}]`
- `supporting_concepts[]`
- `left_out: [{kind, title, reason_text, pages}]` (skipped pages, unused printed exercises)
- optional `replaced_count`
- `GET /v1/sources/{id}/pages/{n}` (image + text layer) for the source column.
- `GET /v1/sources/{id}/diff?from=live&to=draft` → per-item added, changed or removed. This may be computable from `chapter_revisions` parents.
- `GET /v1/sources/{id}/revisions` → history with actor, time and change summary (from `chapter_revisions`).
- Server-authored plain copy for `actions[].label` and status messages, so the UI never maps codes to sentences.

**D-X1. Quick scan at upload.** `POST /v1/uploads/{id}/scan` → page thumbnails, page kind (content, answers, index, blank), quality (ok, unreadable, rotated), detected chapter range, number and title, encrypted flag. Plus a resumable upload (tus or presigned multipart). Possibly no new table, if scan results go into existing checkpoints.

**D-X2. Field-keyed errors** `{field, message}` on register.

**D-X3. Redo with a note.** `regenerate` in `PATCH /draft` accepts `note` and `chips[]` as guidance for the targeted regeneration, recorded in revision provenance.

**D-X4. People. Beyond W2 scope.**
- A `REVIEWER` role (review and publish only; can't upload or delete), via existing user roles.
- Per-chapter assignee, plus a default reviewer per subject and grade.
- Comments on items.
- These **likely need storage beyond `chapter_revisions`** and need explicit approval.

**D-X5. Inbox and notifications. Beyond W2 scope.**
- `GET /v1/partner/inbox`: role-aware waiting items and server-side counts by status, which also fixes the "On this page:" counts.
- In-app notifications, and email for ready-for-review / needs-a-new-copy / published.
- W2 defers `release_outbox`, so this is Phase 1b or later.

**D-X6. Teacher's guide export.** `GET /v1/sources/{id}/lesson.pdf?revision=`.

**D-X7. Student preview.** A short-lived learner-view token for a given revision ("Preview as a student").

**D-X8. Admin.**
- `GET /admin/chapters` (same statuses, paging) and `GET /admin/chapters/{id}/internal` (stages, timings, spend, withheld items with reasons, retries).
- A recovery queue backed by W2's GenEd-operations escalation and cross-chapter link proposals.
- Retire the dual-shape `/admin/ingestions`.

### D-Policy. Prerequisites (from W2, they block the frontend too)
- Amend Rule 7 and ADR 0047 before item acceptance is removed from the UI.
- Settle the visual approval policy.
- Until then, the existing per-item screens must stay behind a flag.

---
## Part F0: Now vs later

### NOW: frontend only, on today's APIs (`/v1/sources`, `/bank`, `/authoring`, `/release`, `/outcome-check`, `/books`, `/learning-outcomes`)

**N1. Plain language everywhere**
- One name per thing (B1). Zoovi is the AI, the GenEd team is the people, and "Core" goes.
- Hide raw codes: outcome names from `/learning-outcomes`, section titles from `/authoring` instead of `section_key`, strand never shown.
- Add a banned-terms vitest.

**N2. Read-only Lesson Map v0** (the transparency feature)
- Assembled from data we already fetch: `/bank` nodes, concepts, goals, questions; `/authoring` section text and concept definitions; `/release` "Lesson steps" (teach/practise/check, completion); `/outcome-check` (page and quote per outcome).
- Shows in teaching order: sections → steps → key ideas, goals, questions (with the learner preview), pictures, common mistakes, and the outcome coverage strip.

**N3. Surface the reasoning already in the payload**
- `meta.source_basis`, `quotes`, `computation`, the question→goal link (`obligation_keys`), and concept `understanding`/`misconceptions`.
- Why ideas are held or not planned, `open_slots` reasons, dropped items from run details, and the revived recommended/duplicate grouping (`BankReviewGroups`).
- Put the chapter text beside every question editor.

**N4. Review workspace fixes**
- Rail in lesson order, with status as a filter.
- No auto-jump to the next step.
- No Esc-close while an editor is dirty.
- Undo toast on bulk accept, where the API allows reverting.
- Persist "app only" locally per chapter.
- Error state for a half-failed load, and a "Couldn't save — Retry" state.

**N5. Dead ends and routing**
- The report's "What to do next" gets a button for every action, and the publish fall-through bug is fixed.
- "Review pictures" opens Pictures.
- Release → Review gets a way back.
- A blocked release, "GenEd problem" and "no outcomes" each get a clear owner message and a contact link.
- Empty states for an empty list and for filters with no results.

**N6. Upload polish (still a modal, or move it to a page)**
- Real upload progress via XHR progress events.
- No closing mid-upload; success toast.
- Drop zone reachable by keyboard; labels linked; `aria-invalid` plus per-field messages.
- Warn before outcomes are cleared on a grade or subject change.
- Clear message for encrypted or unreadable PDFs.
- **Client-side page thumbnail picker** using pdf.js on the uploaded file.

**N7. Honest progress and lighter polling**
- Use the existing `shownPercent` cap at 99.
- Ignore old progress while queued.
- One progress number, not two.
- Remove the triple fetch on mount.

**N8. Navigation**
- "Subjects" becomes **Books**, with the shelf grouped via `GET /books`.
- Nav badge for chapters needing action, counted from the list.

**N9. Accessibility**
- All dialogs on the shared `Modal`.
- Minimum 12–14 px text at AA contrast.
- Status shown with an icon plus a word.

**N10. Visual reskin:** "annotated textbook" (C8) applied to the new and touched screens.

**N11. Admin:** one "Chapters" view, using the same partner status labels instead of raw states.

**N12. Printable teacher's guide:** print stylesheet of the Lesson Map (browser "Save as PDF").

### LATER: needs backend work
**With W2 (D-W2 plus policy):**
- **L1.** Remove per-item acceptance, partner concept matching, the outcome check and separate picture/device approvals. Needs the Rule 7 / ADR 0047 amendment.
- **L2.** One-click upload + start with an Idempotency-Key. Stop the uploader picking outcomes and strands; GenEd maps them.
- **L3.** New status model with `sequence`, "Taking longer than expected", and live + draft shown together.
- **L4.** Optional corrections via `PATCH /draft` (edit, add, remove, replace, reorder, regenerate at chapter, section or step level, with "used in 2 steps" scope).
- **L5.** Revision history, undo (back to the parent revision), compare with live, restore an earlier version.
- **L6.** One "Publish to students" sealed to the exact revision, with stale-draft 409 handling.
- **L7.** "Upload a corrected copy" makes a new revision of the same chapter, not a duplicate.

**Extra asks (D-X):**
- **L8.** `rationale` ("Why?") on every item, page images, quote highlight boxes, a `left_out` list, and server-authored action copy.
- **L9.** Quick scan: auto-detected chapter range, answer pages, unreadable pages.
- **L10.** "Redo with a note" guidance on regenerate.
- **L11.** Field-keyed upload errors.
- **L12.** Reviewer role, assignment and comments. *Beyond W2 scope.*
- **L13.** Inbox, in-app notifications and email. *Beyond W2 scope.*
- **L14.** Server-made teacher's guide PDF and "Preview as a student".
- **L15.** Admin console with internal detail, recovery queue and audit.
## Part F: Phasing (aligned to W2)
1. **P0, with W2 backend:**
   - B1 vocabulary and B2 statuses.
   - Upload page (C1 without the scan).
   - Preparing view.
   - **Read-only Lesson Map with D-X0 provenance**, which is the transparency feature.
   - Publish sheet.
   - Retire the release and authoring modals.
2. **P1:** optional corrections (C4) via `PATCH /draft`, history and undo, compare with live, revise live chapters (C6).
3. **P2:** quick scan and page picker (D-X1), teacher's guide export, student preview.
4. **P3 (needs extra approval):** reviewer role, assignment, comments, inbox and notifications (D-X4/5), admin console (D-X8).
## Part G: Verification
- **Contract tests:**
  - MSW handlers in `src/test/msw/handlers/` for the D-W2 shapes and D-X0 fields.
  - Component tests for every B2 status, plus empty, loading and error states, mirroring `SubjectRegistry.*.test.tsx`.
  - Stale `sequence` dropped; If-Match 409 and publish 409 handled.
- **Copy lint:** no banned terms, snake_case or raw codes in rendered UI.
- **A11y:** axe checks for upload, Lesson Map and corrections. Keyboard-only walkthrough of upload → review → publish.
- **E2E (`e2e/`):** upload → preparing (mocked progress) → Lesson Map → one edit, one redo, one undo → publish → live, then "Make changes" → compare → publish v2.
- **Usability acceptance with 5 non-technical teachers on real chapters:**
  - all publish unaided
  - clean-chapter review in ≤ 3 min (W2 target)
  - zero terminology questions
  - each answers "where did this come from and why?" correctly for 3 random items
- **Deliverables after approval:**
  1. Publish the shareable "Ingestion overhaul: UX layer for W2" doc (Parts A–C, F0, F).
  2. Backend extra requests in detail: `docs/ingestion-ux-backend-handoff.md`.
