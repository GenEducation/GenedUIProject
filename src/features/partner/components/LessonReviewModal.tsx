"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { AlertCircle, Check, CheckCircle2, Loader2, Plus, RotateCcw, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { Select } from "@/components/ui/Select";
import { asError } from "@/utils/errors";
import { sourcesService } from "../services/sourcesService";
import { visualsService } from "../services/visualsService";
import { useLessonPictures, type LessonPicture } from "../hooks/useLessonPictures";
import type { Subject } from "../store/usePartnerStore";
import type { ReasonCode } from "../types/visuals";
import type { AddedQuestion } from "../types/sources";
import { MAX_GUIDANCE, type LessonEdit, type LessonMaterial, type LessonView } from "../types/lesson";
import {
  forgetSent,
  newPrompts,
  picturesFor,
  questionsOf,
  refusal,
  rememberSent,
  sameHeading,
  stepLabel,
  stepsOf,
  tableRows,
  type ReviewStep,
} from "../utils/lessonReview";
import { redrawFailureText } from "../utils/redrawTally";
import { AddQuestion } from "./review/AddQuestion";
import { LessonQuestionText } from "./review/LessonQuestionText";
import { RedrawForm } from "./review/RedrawForm";

const card = "rounded-2xl border border-[#1D6315]/10 bg-white p-4";
const note = "text-[13px] leading-relaxed text-[#1D6315]/65";

/** A picture of the lesson, by its id in the visual library. */
function Picture({ id }: { id: string }) {
  const [shown, setShown] = useState<{ src: string | null; alt: string; caption: string | null } | "failed" | null>(null);
  useEffect(() => {
    let cancelled = false;
    visualsService
      .getCandidate(id)
      .then((v) => !cancelled && setShown({ src: visualsService.imageSrc(v.image_url), alt: v.title, caption: v.spec?.caption ?? null }))
      .catch(() => !cancelled && setShown("failed"));
    return () => {
      cancelled = true;
    };
  }, [id]);
  if (shown === null) return <div className="h-40 rounded-xl bg-[#1D6315]/5 motion-safe:animate-pulse" />;
  if (shown === "failed" || !shown.src) return <p className={note}>This picture couldn&apos;t be loaded.</p>;
  return (
    <figure>
      <a href={shown.src} target="_blank" rel="noreferrer" title="Open full size" className="block cursor-zoom-in">
        {/* eslint-disable-next-line @next/next/no-img-element -- a signed, short-lived address the image optimizer can't fetch */}
        <img src={shown.src} alt={shown.caption ?? shown.alt} className="mx-auto max-h-80 rounded-xl object-contain" />
      </a>
      {shown.caption && <figcaption className={`mt-1.5 ${note}`}>{shown.caption}</figcaption>}
    </figure>
  );
}

/** Paragraphs shown before the rest of the book's text is folded away, so the questions are never far down. */
const TEXT_SHOWN = 4;

/** What the book says in this step, as students are taught it: tables as tables, and long text folded. */
function BookText({ paragraphs }: { paragraphs: string[] }) {
  const [all, setAll] = useState(false);
  // One hidden paragraph is not worth a button.
  const fold = paragraphs.length > TEXT_SHOWN + 1;
  return (
    <div className="mt-4 space-y-3 text-[15.5px] leading-relaxed text-[#1D6315]/85">
      {(all || !fold ? paragraphs : paragraphs.slice(0, TEXT_SHOWN)).map((p, i) => {
        const rows = tableRows(p);
        if (!rows)
          return (
            <p key={i} className="whitespace-pre-line">
              {p}
            </p>
          );
        const [head, ...body] = rows;
        return (
          <div key={i} className="overflow-x-auto rounded-xl border border-[#1D6315]/10 bg-white">
            <table className="w-full text-left text-sm leading-snug">
              <thead className="bg-[#E8F0CC]">
                <tr>
                  {head.map((c, k) => (
                    <th key={k} scope="col" className="px-3 py-2 font-bold">
                      {c}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {body.map((r, j) => (
                  <tr key={j} className="border-t border-[#1D6315]/8">
                    {r.map((c, k) => (
                      <td key={k} className="px-3 py-2 align-top">
                        {c}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      })}
      {fold && (
        <Button size="sm" variant="tertiary" className="-ml-2" aria-expanded={all} onClick={() => setAll(!all)}>
          {all ? "Show less" : "Read the rest"}
        </Button>
      )}
    </div>
  );
}

/** What to do differently, typed in place. */
function NoteBox({
  label,
  placeholder,
  onSave,
  onCancel,
}: {
  label: string;
  placeholder: string;
  onSave: (text: string) => void;
  onCancel: () => void;
}) {
  const [text, setText] = useState("");
  const over = text.trim().length - MAX_GUIDANCE;
  return (
    <div className="mt-3 rounded-xl bg-[#F7F4EA] p-3">
      <textarea
        autoFocus
        aria-label={label}
        placeholder={placeholder}
        value={text}
        rows={2}
        onChange={(e) => setText(e.target.value)}
        className="w-full resize-none rounded-lg border border-[#1D6315]/15 bg-white px-3 py-2 text-sm text-[#1D6315] outline-none focus-visible:border-[#287624]"
      />
      <div className="mt-2 flex items-center justify-end gap-2">
        {over > 0 && <span className="mr-auto text-xs font-bold text-red-700">Too long by {over}</span>}
        <Button size="sm" variant="tertiary" onClick={onCancel}>
          Cancel
        </Button>
        <Button size="sm" disabled={over > 0} onClick={() => onSave(text.trim())}>
          Done
        </Button>
      </div>
    </div>
  );
}

function Pending({ edit, onUndo, disabled }: { edit: LessonEdit; onUndo: () => void; disabled: boolean }) {
  const say = {
    undo: "",
    remove: "Will be removed",
    regenerate: `Zoovi will change this${edit.guidance ? `: “${edit.guidance}”` : ""}`,
    add: "",
  }[edit.operation];
  return (
    <div className="mt-3 flex items-center gap-2 rounded-xl bg-amber-50 px-3 py-1.5 text-[13px] font-semibold text-amber-900">
      <span className="min-w-0 flex-1">{say}</span>
      <Button size="sm" variant="tertiary" disabled={disabled} leadingIcon={<RotateCcw size={13} aria-hidden />} onClick={onUndo}>
        Undo
      </Button>
    </div>
  );
}

/**
 * A chapter's whole lesson over the chapter list: read it step by step, ask for changes, publish once at the end. Changes are
 * collected here and sent together; Zoovi then checks the lesson again and the chapter's row says when it is ready.
 */
export function LessonReviewModal({
  subject,
  onClose,
  onChanged,
}: {
  subject: Subject | null;
  onClose: () => void;
  onChanged: () => void;
}) {
  return (
    <Modal
      open={subject !== null}
      title={subject ? `Lesson: ${subject.title}` : undefined}
      size="full"
      // Closing goes through the lesson's own button, which asks before dropping changes that were not sent.
      dismissOnBackdrop={false}
      dismissOnEscape={false}
      onClose={onClose}
    >
      {subject && <LessonReview key={subject.id} subject={subject} onClose={onClose} onChanged={onChanged} />}
    </Modal>
  );
}

function LessonReview({ subject, onClose, onChanged }: { subject: Subject; onClose: () => void; onChanged: () => void }) {
  const [view, setView] = useState<LessonView | null>(null);
  const [isDraft, setIsDraft] = useState(false);
  const [fresh, setFresh] = useState<Set<string>>(new Set());
  /** The chapter's pictures: publishing accepts the waiting ones shown here, except those left out. */
  const { pictures, reload: loadPictures } = useLessonPictures(subject.id);
  /** New versions the partner has had in front of them: publishing never accepts one unseen without saying so. */
  const [seen, setSeen] = useState<ReadonlySet<string>>(new Set());
  const onSeen = useCallback((id: string) => setSeen((now) => (now.has(id) ? now : new Set(now).add(id))), []);
  const [leftOut, setLeftOut] = useState<ReadonlySet<string>>(new Set());
  const [error, setError] = useState<string | null>(null);
  const [at, setAt] = useState(0);
  /** Corrections not sent yet, one per question, picture or step. */
  const [edits, setEdits] = useState<LessonEdit[]>([]);
  const [writing, setWriting] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [leaving, setLeaving] = useState(false);
  /** A question the partner is writing: leaving its step would lose it. */
  const [unsaved, setUnsaved] = useState(false);
  const [done, setDone] = useState<"sent" | "published" | "included" | null>(null);
  /** The partner asked for the left-out pages back, and has not agreed yet to the lesson being prepared again. */
  const [puttingBack, setPuttingBack] = useState(false);
  /** Something was already sent since the lesson was opened: what is new is told apart from what it asked before that. */
  const sentHere = useRef(false);
  /** Some corrections went through before one was refused: this version can no longer be published. */
  const [partlySent, setPartlySent] = useState(false);
  const digest = useRef("");
  const publishKey = useRef<{ digest: string; key: string } | null>(null);
  const top = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const status = await sourcesService.revisionStatus(subject.id);
      const draft = status.actions.includes("publish") ? status.draft_revision_id : null;
      const id = draft ?? status.live_revision_id;
      if (!id) return setError("This lesson isn't ready to open yet.");
      const [next] = await Promise.all([sourcesService.lesson(subject.id, id), loadPictures()]);
      digest.current = next.digest;
      setIsDraft(draft !== null);
      setFresh(newPrompts(next));
      setView(next);
    } catch (e) {
      setError(refusal(e, "Couldn't open the lesson. Please try again."));
    }
  }, [subject.id, loadPictures]);
  useEffect(() => {
    void load();
  }, [load]);
  useEffect(() => {
    if (top.current) top.current.scrollTop = 0;
  }, [at]);

  const editOf = (id: string) => edits.find((e) => e.resource_id === id);
  const drop = (id: string) => setEdits((all) => all.filter((e) => e.resource_id !== id));
  const add = (edit: Omit<LessonEdit, "scope">) => {
    setWriting(null);
    setEdits((all) => [...all.filter((e) => e.resource_id !== edit.resource_id), { ...edit, scope: "shared" }]);
  };

  /** One at a time: each correction makes a new draft, and the next one must name it. */
  const send = async () => {
    if (!view) return;
    setBusy(true);
    setError(null);
    let sent = 0;
    try {
      for (const edit of edits) {
        const { revision_id } = await sourcesService.editLesson(subject.id, digest.current, edit);
        sent += 1;
        rememberSent(view, !sentHere.current);
        sentHere.current = true;
        drop(edit.resource_id);
        if (sent < edits.length) digest.current = (await sourcesService.lesson(subject.id, revision_id)).digest;
      }
      setDone("sent");
    } catch (e) {
      // The lesson moved on before anything was sent: show the latest; the changes stay here to send again.
      if (sent === 0 && !partlySent && asError(e).status === 409) await load();
      const why = refusal(e, "Zoovi can't make this change. Undo it, or word it differently.");
      if (sent > 0 || partlySent) {
        setPartlySent(true);
        // The draft may have moved on since: read which version the rest must name.
        await sourcesService
          .revisionStatus(subject.id)
          .then((s) => sourcesService.lesson(subject.id, s.draft_revision_id ?? s.live_revision_id ?? view.revision_id))
          .then((v) => {
            digest.current = v.digest;
          })
          .catch(() => {});
      }
      // Back to the step whose change was refused, so nobody has to look for it.
      const refused = edits[sent]?.resource_id;
      const where = stepsOf(view).findIndex(
        (x) => x.node_id === refused || x.materials.some((m) => m.resource_id === refused),
      );
      if (asError(e).status === 422 && where >= 0) setAt(where);
      setError(sent > 0 ? `${sent} sent, the rest are still here. ${why}` : why);
    } finally {
      setBusy(false);
      onChanged();
    }
  };

  /** Into the step at once: nothing is prepared again, and changes not sent yet stay here. Null when it is in, or why not. */
  const accept = async (stepId: string, question: AddedQuestion): Promise<string | null> => {
    if (!view) return null;
    setBusy(true);
    try {
      await sourcesService.editLesson(subject.id, digest.current, {
        resource_id: stepId,
        target: "node",
        scope: "shared",
        operation: "add",
        value: { kind: "question", question },
      });
      rememberSent(view, !sentHere.current);
      sentHere.current = true;
      await load();
      setWriting(null);
      return null;
    } catch (e) {
      // The lesson moved on: show the latest, with the question still here to accept again.
      if (asError(e).status === 409 && !partlySent) await load();
      return refusal(e, "Couldn't add the question. Please try again.");
    } finally {
      setBusy(false);
      onChanged();
    }
  };

  /** Send a picture back for a new one, or ask again after a failed try. The step keeps its place for it meanwhile. */
  const redraw = async (picture: LessonPicture, reasons: ReasonCode[], text: string | null) => {
    setBusy(true);
    setError(null);
    try {
      if (picture.redraw) await visualsService.regenerate(picture.id, { reason_codes: reasons, note: text });
      else
        await visualsService.decide(picture.id, {
          content_hash: picture.content_hash,
          decision: "reject",
          reason_codes: reasons,
          note: text,
          regenerate: true,
        });
      setWriting(null);
      await loadPictures();
    } catch (e) {
      // The picture moved on: show the latest, with what was written still here to send again.
      if (asError(e).status === 409) await loadPictures().catch(() => {});
      setError(refusal(e, "Couldn't ask for a new picture. Please try again."));
    } finally {
      setBusy(false);
      onChanged();
    }
  };

  const publish = async () => {
    if (!view) return;
    if (publishKey.current?.digest !== view.digest) publishKey.current = { digest: view.digest, key: crypto.randomUUID() };
    setBusy(true);
    setError(null);
    try {
      // The pictures first: a lesson never goes live saying it has pictures that were not accepted.
      const waiting = pictures.filter((p) => p.state === "pending" && !leftOut.has(p.id));
      if (waiting.length > 0) {
        const { conflicts } = await visualsService.acceptAll(subject.id, waiting);
        if (conflicts.length > 0) {
          await load();
          setAt(0);
          setError("Some pictures changed since you opened the lesson. Have a look, then publish.");
          return;
        }
      }
      await sourcesService.publishLesson(subject.id, view, publishKey.current.key);
      forgetSent(subject.id);
      setDone("published");
    } catch (e) {
      if (asError(e).status === 409) {
        // The lesson moved on: show the latest version before anything is published.
        await load();
        setAt(0);
      }
      setError(refusal(e, "Couldn't publish. Please try again."));
    } finally {
      setBusy(false);
      onChanged();
    }
  };

  /** The left-out pages were lessons after all: the chapter is prepared again with them, and this lesson goes away. */
  const putBack = async () => {
    setBusy(true);
    setError(null);
    try {
      await sourcesService.decideExcludedPages(subject.id, "include");
      forgetSent(subject.id);
      setDone("included");
    } catch (e) {
      setError(refusal(e, "Couldn't put the pages back. Please try again."));
    } finally {
      setBusy(false);
      onChanged();
    }
  };

  const close = () => ((edits.length > 0 || unsaved) && !done ? setLeaving(true) : onClose());
  const steps = view ? stepsOf(view) : [];
  const last = at >= steps.length;
  const step = steps[at];
  const cut = subject.excluded_pages;
  const onePage = cut?.first_page === cut?.last_page;
  const drawing = pictures.filter((p) => p.redraw?.state === "drawing").length;
  const unseen = steps.findIndex((_, i) =>
    picturesFor(pictures, steps, i).some((p) => p.parent_id && p.state === "pending" && !leftOut.has(p.id) && !seen.has(p.id)),
  );

  if (done)
    return (
      <div className="flex h-full min-h-80 flex-col items-center justify-center gap-3 p-8 text-center" role="status">
        <CheckCircle2 size={52} className="text-[#287624]" aria-hidden />
        <h3 className="text-2xl font-bold text-[#1D6315]">{done === "published" ? "It's live" : "Zoovi is on it"}</h3>
        <p className="max-w-sm text-[15px] leading-relaxed text-[#1D6315]/70">
          {done === "published"
            ? "Students can open this lesson now."
            : done === "included"
              ? "Zoovi is preparing the lesson again with those pages. You'll see Review on the chapter when it's ready."
              : "Zoovi makes your changes and checks the lesson again. You'll see Review on the chapter when it's ready, and you can undo from there."}
        </p>
        <Button pill className="mt-2" onClick={onClose}>
          Back to chapters
        </Button>
      </div>
    );

  return (
    <div className="flex h-full min-h-0 flex-col text-[#1D6315]">
      <header className="flex items-center gap-3 border-b border-[#1D6315]/8 px-5 py-3.5">
        <div className="min-w-0 flex-1">
          <p className="truncate text-lg font-bold">{subject.title}</p>
          <p className="truncate text-xs text-[#1D6315]/60">
            {subject.book_title} · Chapter {subject.chapter_ordinal}
          </p>
        </div>
        {view && steps.length > 0 && (
          <div className="w-40 sm:w-56">
            <Select
              aria-label="Go to step"
              disabled={busy || unsaved}
              value={String(at)}
              onChange={(v) => {
                setWriting(null);
                setAt(Number(v));
              }}
              options={[
                ...steps.map((s, i) => ({ value: String(i), label: stepLabel(s, i) })),
                { value: String(steps.length), label: "Finish" },
              ]}
            />
          </div>
        )}
        <Button iconOnly size="sm" variant="tertiary" aria-label="Close" disabled={busy} onClick={close}>
          <X size={18} />
        </Button>
      </header>

      <div ref={top} className="min-h-0 flex-1 overflow-y-auto bg-[#FCFBF6] px-5 py-6 sm:px-8">
        {!view && !error && (
          <p className="flex items-center gap-2 text-sm font-semibold text-[#1D6315]/60" role="status">
            <Loader2 size={16} className="animate-spin" aria-hidden /> Opening the lesson…
          </p>
        )}
        {step && (
          <StepBody
            key={step.node_id}
            step={step}
            number={at + 1}
            fresh={fresh}
            pictures={picturesFor(pictures, steps, at).filter((p) => isDraft || !p.redraw)}
            onRedraw={isDraft ? redraw : null}
            onSeen={onSeen}
            leftOut={leftOut}
            onLeaveOut={(id, out) =>
              setLeftOut((now) => {
                const next = new Set(now);
                if (out) next.add(id);
                else next.delete(id);
                return next;
              })
            }
            writing={writing}
            setWriting={setWriting}
            editOf={editOf}
            add={add}
            drop={drop}
            busy={busy}
            sourceId={subject.id}
            removed={edits.filter((e) => e.operation === "remove" && e.target === "item").map((e) => e.resource_id)}
            onWriting={setUnsaved}
            onAccept={(question) => accept(step.node_id, question)}
          />
        )}
        {view && last && (
          <div>
            <h3 className="text-2xl font-bold">
              {edits.length > 0
                ? "Send your changes"
                : partlySent
                  ? "Zoovi is checking your changes"
                  : isDraft
                    ? "Ready for your students?"
                    : "This lesson is live"}
            </h3>
            <p className="mt-1.5 text-[15px] leading-relaxed text-[#1D6315]/70">
              {edits.length > 0
                ? "Zoovi makes them and checks the lesson again. Then you publish."
                : partlySent
                  ? "You can publish once they're ready."
                  : isDraft
                    ? "Students get exactly the lesson you just read."
                    : "To change something, go to its step."}
            </p>
            {isDraft && unseen >= 0 && (
              <div role="note" className={`mt-4 ${card} !p-3 text-sm leading-snug`}>
                <p>A new picture is ready. Have a look before you publish.</p>
                <Button size="sm" variant="tertiary" className="-mb-1 -ml-2 mt-2" disabled={busy} onClick={() => setAt(unseen)}>
                  {`See the new picture in step ${unseen + 1}`}
                </Button>
              </div>
            )}
            {isDraft && drawing > 0 && (
              <p role="note" className={`mt-4 ${card} !p-3 text-sm leading-snug`}>
                {drawing === 1 ? "1 picture is" : `${drawing} pictures are`} still being drawn. If you publish now, the lesson goes live
                without {drawing === 1 ? "it" : "them"}.
              </p>
            )}
            {cut && cut.status !== "included" && (
              <div role="note" className={`mt-4 ${card} !p-3 text-sm leading-snug`}>
                <p>
                  {puttingBack
                    ? `Zoovi prepares this lesson again with ${onePage ? "this page" : "these pages"}. It takes a while, and the new lesson replaces this one.`
                    : onePage
                      ? `Page ${cut.first_page} isn't in this lesson. It looks like the book's answers page, so Zoovi left it out.`
                      : `Pages ${cut.first_page} to ${cut.last_page} aren't in this lesson. They look like the book's answers, so Zoovi left them out.`}
                </p>
                {cut.status === "pending" && isDraft && !partlySent && edits.length === 0 && (
                  <div className="-mb-1 -ml-2 mt-2 flex gap-1">
                    {puttingBack ? (
                      <>
                        <Button size="sm" variant="tertiary" loading={busy} onClick={() => void putBack()}>
                          Prepare again
                        </Button>
                        <Button size="sm" variant="tertiary" disabled={busy} onClick={() => setPuttingBack(false)}>
                          Cancel
                        </Button>
                      </>
                    ) : (
                      <Button size="sm" variant="tertiary" disabled={busy} onClick={() => setPuttingBack(true)}>
                        {onePage ? "Put it back" : "Put them back"}
                      </Button>
                    )}
                  </div>
                )}
              </div>
            )}
            <h4 className="mb-2 mt-6 text-sm font-bold">What students learn</h4>
            <ul className="space-y-2">
              {view.coverage.map((c) => (
                <li key={c.official_id} className={`${card} flex items-start gap-3 !p-3 text-sm leading-snug`}>
                  <Check size={16} className={`mt-0.5 shrink-0 ${c.checked ? "text-[#287624]" : "text-[#1D6315]/25"}`} aria-hidden />
                  <span>
                    {c.wording || "An outcome of this chapter"}
                    {!c.checked && <span className="block text-xs text-[#1D6315]/55">Taught, not checked by a question</span>}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {error && (
        <div role="alert" className="flex items-center gap-2 border-t border-red-200 bg-red-50 px-5 py-2.5 text-[13px] font-semibold text-red-700">
          <AlertCircle size={15} className="shrink-0" aria-hidden />
          <span className="flex-1">{error}</span>
          {!view && (
            <Button size="sm" variant="secondary" onClick={() => void load()}>
              Try again
            </Button>
          )}
        </div>
      )}

      {leaving ? (
        <footer role="alertdialog" aria-label="Changes not sent" className="flex flex-wrap items-center gap-2 border-t border-amber-200 bg-amber-50 px-5 py-3.5">
          <p className="min-w-0 flex-1 text-sm font-bold text-amber-900">{unsaved ? "Leave without adding your question?" : "Leave without sending your changes?"}</p>
          <Button variant="tertiary" onClick={onClose}>
            Leave
          </Button>
          <Button autoFocus onClick={() => setLeaving(false)}>
            Stay
          </Button>
        </footer>
      ) : (
        view && (
          <footer className="flex items-center gap-3 border-t border-[#1D6315]/8 px-5 py-3.5">
            <Button variant="tertiary" disabled={at === 0 || busy || unsaved} onClick={() => { setWriting(null); setAt(at - 1); }}>
              Back
            </Button>
            <p className="flex-1 text-center text-[13px] font-semibold text-[#1D6315]/60" aria-live="polite">
              {unsaved ? "Add or cancel your question first" : edits.length > 0 ? `${edits.length} ${edits.length === 1 ? "change" : "changes"} to send` : last ? "" : `Step ${at + 1} of ${steps.length}`}
            </p>
            {!last ? (
              <Button pill disabled={busy || unsaved} onClick={() => { setWriting(null); setAt(at + 1); }}>
                Next
              </Button>
            ) : edits.length > 0 ? (
              <Button pill loading={busy} onClick={() => void send()}>
                Send to Zoovi
              </Button>
            ) : isDraft && !partlySent ? (
              <Button pill loading={busy} onClick={() => void publish()}>
                Publish to students
              </Button>
            ) : (
              <Button pill onClick={onClose}>
                Done
              </Button>
            )}
          </footer>
        )
      )}
    </div>
  );
}

/** One of the step's pictures: leave it out, have it drawn again, or wait for the new one in its place. */
function LibraryPicture({
  picture: p,
  out,
  busy,
  writing,
  setWriting,
  onLeaveOut,
  onRedraw,
  onSeen,
}: {
  picture: LessonPicture;
  out: boolean;
  busy: boolean;
  writing: boolean;
  setWriting: (id: string | null) => void;
  onLeaveOut: (id: string, out: boolean) => void;
  onRedraw: ((picture: LessonPicture, reasons: ReasonCode[], note: string | null) => Promise<void>) | null;
  onSeen: (id: string) => void;
}) {
  useEffect(() => onSeen(p.id), [p.id, onSeen]);
  const drawing = p.redraw?.state === "drawing";
  const failed = p.redraw?.state === "failed";
  return (
    <li className={`${card} ${writing ? "sm:col-span-2" : ""}`}>
      {p.parent_id && p.state === "pending" && <p className="mb-2 text-xs font-bold text-[#287624]">New picture</p>}
      <div className={out || p.redraw ? "opacity-45" : undefined}>
        <Picture id={p.id} />
      </div>
      {drawing && (
        <div role="status" className="mt-3 flex items-start gap-2 text-[13px] leading-snug">
          <Loader2 size={15} className="mt-0.5 shrink-0 motion-safe:animate-spin" aria-hidden />
          <div>
            <p className="font-semibold">Drawing a new picture…</p>
            <p className="text-[#1D6315]/65">It takes a minute or two and shows up here. You can carry on.</p>
          </div>
        </div>
      )}
      {failed && <p className="mt-3 text-[13px] font-semibold leading-snug text-red-700">{redrawFailureText(p.redraw?.failure ?? null)}</p>}
      {writing && onRedraw && !drawing ? (
        <RedrawForm
          picture={p}
          busy={busy}
          onCancel={() => setWriting(null)}
          onSend={(reasons, text) => void onRedraw(p, reasons, text)}
        />
      ) : (
        <div className="-mb-1 -ml-2 mt-2 flex gap-1 empty:hidden">
          {onRedraw && !out && (p.state === "pending" || failed) && (
            <Button
              size="sm"
              variant="tertiary"
              aria-label={failed ? `Try again: ${p.title}` : `Redraw picture: ${p.title}`}
              disabled={busy}
              onClick={() => setWriting(p.id)}
            >
              {failed ? "Try again" : "Redraw"}
            </Button>
          )}
          {p.state === "pending" && (
            <Button
              size="sm"
              variant="tertiary"
              aria-label={`${out ? "Put back" : "Leave out"} picture: ${p.title}`}
              disabled={busy}
              onClick={() => onLeaveOut(p.id, !out)}
            >
              {out ? "Left out · Put back" : "Leave out"}
            </Button>
          )}
        </div>
      )}
    </li>
  );
}

function StepBody({
  step,
  number,
  fresh,
  pictures: library,
  onRedraw,
  onSeen,
  leftOut,
  onLeaveOut,
  writing,
  setWriting,
  editOf,
  add,
  drop,
  busy,
  sourceId,
  removed,
  onWriting,
  onAccept,
}: {
  step: ReviewStep;
  number: number;
  fresh: Set<string>;
  pictures: LessonPicture[];
  /** Null when the lesson is live: a new picture could no longer go into it. */
  onRedraw: ((picture: LessonPicture, reasons: ReasonCode[], note: string | null) => Promise<void>) | null;
  onSeen: (id: string) => void;
  leftOut: ReadonlySet<string>;
  onLeaveOut: (id: string, out: boolean) => void;
  writing: string | null;
  setWriting: (id: string | null) => void;
  editOf: (id: string) => LessonEdit | undefined;
  add: (edit: Omit<LessonEdit, "scope">) => void;
  drop: (id: string) => void;
  busy: boolean;
  sourceId: string;
  removed: string[];
  onWriting: (open: boolean) => void;
  onAccept: (question: AddedQuestion) => Promise<string | null>;
}) {
  const teaching = step.materials.find((m) => m.kind === "teaching");
  const pictures = step.materials.filter((m) => m.kind === "visual");
  const questions = questionsOf(step);
  /** Change and Remove for one question or picture, or what was asked of it. */
  const controls = (m: LessonMaterial, what: string) => {
    const edit = editOf(m.resource_id);
    const target = m.kind === "visual" ? "visual" : "item";
    if (edit) return <Pending edit={edit} disabled={busy} onUndo={() => drop(m.resource_id)} />;
    if (writing === m.resource_id)
      return (
        <NoteBox
          label={`What should change about ${what}?`}
          placeholder="What should be different?"
          onCancel={() => setWriting(null)}
          onSave={(guidance) =>
            add({ resource_id: m.resource_id, target, operation: "regenerate", ...(guidance ? { guidance } : {}) })
          }
        />
      );
    return (
      <div className="-mb-1 -ml-2 mt-2 flex gap-1">
        {/* A figure that is part of the lesson itself can only be removed: only the step's own pictures can be redrawn. */}
        {target === "item" && (
          <Button size="sm" variant="tertiary" aria-label={`Change ${what}`} disabled={busy} onClick={() => setWriting(m.resource_id)}>
            Change
          </Button>
        )}
        <Button
          size="sm"
          variant="tertiary"
          aria-label={`Remove ${what}`}
          disabled={busy}
          onClick={() => add({ resource_id: m.resource_id, target, operation: "remove" })}
        >
          Remove
        </Button>
      </div>
    );
  };

  return (
    <article>
      {!sameHeading(step.section, step.title) && <p className="text-[13px] font-semibold text-[#1D6315]/60">{step.section}</p>}
      <h3 className="text-2xl font-bold leading-tight">{step.title}</h3>

      {teaching?.kind === "teaching" && (
        // The book's text often opens with the step's own heading, already shown above.
        <BookText paragraphs={teaching.content.text.filter((p, i) => i > 0 || !sameHeading(p, step.title))} />
      )}

      {library.length > 0 && (
        <ul className="mt-4 grid gap-3 sm:grid-cols-2" aria-label="Pictures">
          {library.map((p) => (
            <LibraryPicture
              key={p.id}
              picture={p}
              out={leftOut.has(p.id)}
              busy={busy}
              writing={writing === p.id}
              setWriting={setWriting}
              onLeaveOut={onLeaveOut}
              onRedraw={onRedraw}
              onSeen={onSeen}
            />
          ))}
        </ul>
      )}

      {pictures.map((m, i) => (
        <div key={m.resource_id} className={`mt-4 ${card}`}>
          <Picture id={m.resource_id} />
          {controls(m, `picture ${i + 1}`)}
        </div>
      ))}

      <h4 className="mb-2 mt-7 text-sm font-bold">
        {questions.length === 0 ? "No questions in this step" : questions.length === 1 ? "1 question" : `${questions.length} questions`}
      </h4>
      <ol className="space-y-3">
        {questions.map((m, i) => {
          const webOnly = m.profiles.some((p) => p.profile === "device" && !p.available);
          const removed = editOf(m.resource_id)?.operation === "remove";
          return (
            <li key={m.resource_id} className={card}>
              <div className={removed ? "opacity-45" : undefined}>
                {(fresh.has(m.content.prompt) || webOnly || m.kind === "activity") && (
                  <p className="mb-1 flex gap-2 text-xs font-bold text-[#287624]">
                    {fresh.has(m.content.prompt) && <span>New</span>}
                    {m.kind === "activity" && <span>Activity</span>}
                    {webOnly && <span className="text-[#1D6315]/55">Web only</span>}
                  </p>
                )}
                <LessonQuestionText question={m.content} />
              </div>
              {controls(m, `question ${i + 1} of step ${number}`)}
            </li>
          );
        })}
      </ol>

      {writing === step.node_id ? (
        <AddQuestion
          sourceId={sourceId}
          stepId={step.node_id}
          removed={removed}
          onWriting={onWriting}
          busy={busy}
          onAccept={onAccept}
          onClose={() => setWriting(null)}
        />
      ) : (
        <Button
          size="sm"
          variant="tertiary"
          className="-ml-2 mt-2"
          disabled={busy}
          leadingIcon={<Plus size={14} aria-hidden />}
          onClick={() => setWriting(step.node_id)}
        >
          Add a question
        </Button>
      )}
    </article>
  );
}
