"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ChevronDown,
  Images,
  Loader2,
  Rocket,
  ShieldCheck,
  X,
} from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { asError } from "@/utils/errors";
import { ApiRequestError } from "@/utils/authFetch";
import { sourcesService } from "../services/sourcesService";
import {
  REJECT_REASONS,
  type ReleaseProposal,
  type ReleaseReason,
  type SourceRelease,
} from "../types/sources";
import { groupByKind, summarize } from "../utils/releaseSummary";
import { buildLookup, type ReleaseLookup } from "../utils/releaseDetails";
import { ReleaseProposalDetails } from "./ReleaseProposalDetails";
import { RedrawTallyBar } from "./visuals/RedrawTallyBar";
import {
  ReadyForStudents,
  conceptNames,
  type ConceptNames,
} from "./DeviceFit";
import { openRedrawsFrom, openRedrawsText } from "../utils/redrawTally";
import type { VisualRedrawTally } from "../types/visuals";
import type { Subject } from "../store/usePartnerStore";
import { StateChip } from "./StateMark";
import { actionCopy } from "../utils/partnerLifecycle";

interface SourceReleaseModalProps {
  /** The chapter whose release to review; null keeps the popup closed. */
  subject: Subject | null;
  onClose: () => void;
  /** Published: the registry refreshes. */
  onPublished: () => void;
  /** Queue the chapter's next run (used when there is nothing to review yet). */
  /** Open the chapter's visuals on its redraws (from the redraw warning); no link without it. */
  onReviewRedraws?: (subject: Subject) => void;
  /** Open the question review at a step short on the device (accept a draft there, then Approve & build). */
  onOpenStep?: (subject: Subject, sectionKey: string) => void;
}

/**
 * Review and publish a chapter (ADR 0014 decision 10): every part of the run's
 * release (concepts, questions, lesson steps…) needs the partner's accept,
 * bound to the exact content shown; then the chapter is published and the
 * school's students can open it. Decisions are final, so each is sent as it is
 * made, and the release is reloaded after.
 */
export function SourceReleaseModal(props: SourceReleaseModalProps) {
  const { subject, onClose } = props;
  return (
    <Modal
      open={!!subject}
      onClose={onClose}
      size="full"
      title={subject ? `Review ${subject.title}` : "Review"}
      panelStyle={{ maxWidth: "min(920px, 100%)", background: "#F7F4EA" }}
    >
      {subject && (
        <ReleaseBody key={subject.source_id} {...props} subject={subject} />
      )}
    </Modal>
  );
}

function ReleaseBody({
  subject,
  onClose,
  onPublished,
  onReviewRedraws,
  onOpenStep,
}: SourceReleaseModalProps & { subject: Subject }) {
  const [data, setData] = useState<SourceRelease | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null); // a proposal id, a group kind, "all", "publish" or "rerun"
  // Redraws still open when "Publish" was pressed: the partner is asked before publishing anyway.
  const [confirmRedraws, setConfirmRedraws] =
    useState<VisualRedrawTally | null>(null);

  const load = useCallback(async () => {
    try {
      setData(await sourcesService.release(subject.source_id));
      setLoadError(null);
    } catch (e) {
      setLoadError(
        asError(e).message || "Couldn't load this chapter's review.",
      );
    }
  }, [subject.source_id]);

  useEffect(() => {
    void load();
  }, [load]);

  const decide = async (
    key: string,
    proposals: ReleaseProposal[],
    decision: "accept" | "reject",
    reason?: ReleaseReason,
  ) => {
    setBusy(key);
    setError(null);
    try {
      const results = await sourcesService.decideRelease(
        subject.source_id,
        proposals.map((p) => ({
          proposal_id: p.id,
          content_hash: p.content_hash,
          decision,
          reasons: [
            decision === "accept"
              ? "accepted_as_is"
              : (reason as ReleaseReason),
          ],
        })),
      );
      const refused = results.filter((r) => !r.recorded);
      if (refused.length)
        setError(
          `${refused.length} decision${refused.length === 1 ? " wasn't" : "s weren't"} recorded: ${refused[0].error ?? "refused"}`,
        );
      await load();
    } catch (e) {
      setError(
        asError(e).message || "The decision wasn't saved. Please try again.",
      );
    } finally {
      setBusy(null);
    }
  };

  /**
   * Publish; while redraws are still open, ask first. The server checks too:
   * a redraw asked for after this view loaded comes back as 409
   * `redraws_open`, which opens the same question.
   */
  const publish = async (anyway = false) => {
    if (!data?.release.artifact_hash) return;
    const open = data.visual_review?.redraws;
    if (!anyway && open && open.open > 0) {
      setConfirmRedraws(open);
      return;
    }
    setBusy("publish");
    setError(null);
    try {
      await sourcesService.publishRelease(
        subject.source_id,
        data.release.artifact_hash,
        anyway,
      );
      setConfirmRedraws(null);
      await load();
      onPublished();
    } catch (e) {
      const asked =
        e instanceof ApiRequestError ? openRedrawsFrom(e.details) : null;
      if (asked) {
        setConfirmRedraws(asked);
        void load();
      } else {
        setConfirmRedraws(null);
        setError(
          asError(e).message ||
            "The chapter wasn't published. Please try again.",
        );
      }
    } finally {
      setBusy(null);
    }
  };

  // A step short on a surface names its concepts; the release only has their keys, the bank has their titles.
  const [names, setNames] = useState<ConceptNames | undefined>(undefined);
  const anyShort = !!data?.readiness?.some((r) => !r.ready);
  useEffect(() => {
    if (!anyShort || names) return;
    let gone = false;
    sourcesService
      .bank(subject.source_id)
      .then((pkg) => {
        if (!gone) setNames(conceptNames(pkg.nodes));
      })
      .catch(() => {}); // the gaps still read without names
    return () => {
      gone = true;
    };
  }, [anyShort, names, subject.source_id]);

  const proposals = useMemo(() => data?.proposals ?? [], [data]);
  // Names for the ids parts point at (a question's concepts, a step's sections…), from the whole release.
  const lookup = useMemo(() => buildLookup(proposals), [proposals]);
  const pending = proposals.filter((p) => p.state === "pending");
  const rejected = proposals.filter((p) => p.state === "rejected");
  const accepted = proposals.length - pending.length - rejected.length;
  const published = data?.release.state === "published";
  const blocked = data?.release.state === "blocked";
  const canPublish =
    !!data &&
    !published &&
    !blocked &&
    pending.length === 0 &&
    rejected.length === 0 &&
    !!data.release.artifact_hash;

  return (
    <div className="flex flex-col min-h-full">
      <header className="shrink-0 flex items-start gap-4 px-5 md:px-7 pt-6 pb-4 bg-white border-b border-[#1D6315]/5">
        <div className="h-11 w-11 shrink-0 rounded-2xl bg-[#287624] text-white flex items-center justify-center">
          <ShieldCheck size={20} />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-[10px] font-black uppercase tracking-widest text-[#1D6315]/40">
            Review &amp; publish
          </p>
          <div className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1">
            <h2 className="min-w-0 text-lg md:text-xl font-black text-[#1D6315] tracking-tight truncate">
              {subject.title}
            </h2>
            <StateChip subject={subject} />
          </div>
          <p className="text-xs text-[#1D6315]/60 mt-1 max-w-xl">
            Check what Zoovi made from your chapter. Everything needs your
            accept before students can open it; a part you reject stops the
            chapter from being published until Zoovi prepares a new version.
          </p>
        </div>
        <Button
          iconOnly
          variant="tertiary"
          aria-label="Close"
          onClick={onClose}
        >
          <X size={18} />
        </Button>
      </header>

      <div className="flex-1 px-5 md:px-7 py-5 flex flex-col gap-4">
        {loadError ? (
          <div className="py-10 flex flex-col items-center gap-4 text-center">
            <p
              role="alert"
              className="text-sm font-bold text-[#1D6315]/70 max-w-md"
            >
              {loadError}
            </p>
            <Button variant="secondary" onClick={() => void load()}>
              Reload
            </Button>
          </div>
        ) : !data ? (
          <p className="flex items-center justify-center gap-2 text-sm font-bold text-[#1D6315]/40 py-10">
            <Loader2 size={16} className="animate-spin" aria-hidden /> Loading
            the review…
          </p>
        ) : (
          <>
            {published ? (
              <p
                role="status"
                className="flex items-center gap-2 rounded-2xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm font-bold text-emerald-800"
              >
                <CheckCircle2 size={16} aria-hidden /> Published. Students of
                your school can open this chapter.
              </p>
            ) : blocked ? (
              <p
                role="status"
                className="flex items-center gap-2 rounded-2xl bg-amber-50 border border-amber-200 px-4 py-3 text-sm font-bold text-amber-800"
              >
                <AlertCircle size={16} aria-hidden /> This version didn&apos;t pass
                Zoovi&apos;s final checks. Zoovi will prepare a new one; you
                don&apos;t need to do anything.
              </p>
            ) : null}

            {!published && data?.live?.state === "published" && (
              <p
                role="note"
                className="flex items-center gap-2 rounded-2xl bg-sky-50 border border-sky-200 px-4 py-3 text-sm text-sky-900"
              >
                <CheckCircle2 size={16} aria-hidden /> Students still see the
                version you published earlier. Publishing this one replaces it.
              </p>
            )}

            {data.visual_review && data.visual_review.targets.total > 0 && (
              <div className="flex flex-col gap-2">
                <p className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-[#1D6315]/40">
                  <Images size={12} aria-hidden /> Teaching visuals
                </p>
                <RedrawTallyBar
                  summary={data.visual_review}
                  onShowRedraws={
                    onReviewRedraws ? () => onReviewRedraws(subject) : undefined
                  }
                />
                {!published && data.visual_review.redraws.open > 0 && (
                  <p
                    role="note"
                    className="flex items-center gap-2 rounded-2xl bg-amber-50 border border-amber-200 px-4 py-3 text-sm font-bold text-amber-800"
                  >
                    <AlertCircle size={16} className="shrink-0" aria-hidden />
                    {openRedrawsText(data.visual_review.redraws)}. Review them
                    before publishing, or publish now and review them after.
                  </p>
                )}
              </div>
            )}

            <ReadyForStudents
              readiness={data.readiness}
              names={names}
              onOpenStep={!published && onOpenStep ? (key) => onOpenStep(subject, key) : undefined}
            />

            <div className="grid grid-cols-3 gap-2.5">
              <Count
                label="To review"
                value={pending.length}
                tone={pending.length ? "warn" : "neutral"}
              />
              <Count label="Accepted" value={accepted} tone="good" />
              <Count
                label="Rejected"
                value={rejected.length}
                tone={rejected.length ? "bad" : "neutral"}
              />
            </div>

            {groupByKind(proposals).map((g) => (
              <KindGroup
                key={g.kind}
                label={g.info.label}
                hint={g.info.hint}
                proposals={g.proposals}
                lookup={lookup}
                readOnly={published}
                busy={busy}
                onAcceptAll={(ps) => void decide(g.info.label, ps, "accept")}
                onDecide={(p, decision, reason) =>
                  void decide(p.id, [p], decision, reason)
                }
              />
            ))}
          </>
        )}
      </div>

      {data && !published && (
        <footer className="sticky bottom-0 shrink-0 bg-white border-t border-[#1D6315]/5 px-5 md:px-7 py-4 flex flex-col gap-3">
          {error && (
            <p
              role="alert"
              className="flex items-start gap-2 text-xs font-bold text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-2"
            >
              <AlertCircle size={14} className="mt-px shrink-0" aria-hidden />{" "}
              {error}
            </p>
          )}
          {confirmRedraws ? (
            <div
              role="alertdialog"
              aria-label="Publish anyway?"
              className="flex flex-col sm:flex-row sm:items-center gap-3 rounded-2xl bg-amber-50 border border-amber-200 px-4 py-3"
            >
              <div className="flex-1 min-w-0">
                <p className="text-sm font-black text-amber-900">
                  {openRedrawsText(confirmRedraws)}. Publish anyway?
                </p>
                <p className="mt-0.5 text-xs font-bold text-amber-800/80">
                  A redraw you accept later still reaches lessons. A question
                  waiting for its picture stays out until the chapter is run
                  again.
                </p>
              </div>
              <Button
                variant="secondary"
                disabled={busy === "publish"}
                onClick={() => setConfirmRedraws(null)}
              >
                Wait for redraws
              </Button>
              <Button
                leadingIcon={<Rocket size={14} />}
                loading={busy === "publish"}
                onClick={() => void publish(true)}
              >
                Publish anyway
              </Button>
            </div>
          ) : (
            <div className="flex flex-col sm:flex-row sm:items-center gap-3">
              <p className="flex-1 text-xs font-bold text-[#1D6315]/55">
                {rejected.length
                  ? "A rejected part stops publishing until Zoovi prepares a new version."
                  : pending.length
                    ? `${pending.length} part${pending.length === 1 ? "" : "s"} left to review`
                    : "Everything is accepted."}
              </p>
              {pending.length > 0 && (
                <Button
                  variant="secondary"
                  leadingIcon={<Check size={14} />}
                  loading={busy === "all"}
                  disabled={!!busy}
                  onClick={() => void decide("all", pending, "accept")}
                >
                  Accept all {pending.length}
                </Button>
              )}
              {rejected.length > 0 ? null : (
                <Button
                  leadingIcon={<Rocket size={14} />}
                  loading={busy === "publish"}
                  disabled={!canPublish || (!!busy && busy !== "publish")}
                  onClick={() => void publish()}
                >
                  {actionCopy("publish").button}
                </Button>
              )}
            </div>
          )}
        </footer>
      )}
    </div>
  );
}

function Count({
  label,
  value,
  tone,
}: {
  label: string;
  value: number;
  tone: "good" | "warn" | "bad" | "neutral";
}) {
  const color = {
    good: "text-emerald-700",
    warn: "text-amber-700",
    bad: "text-red-700",
    neutral: "text-[#1D6315]",
  }[tone];
  return (
    <div className="rounded-2xl bg-white border border-[#1D6315]/5 px-4 py-3">
      <p className="text-[10px] font-black uppercase tracking-widest text-[#1D6315]/40">
        {label}
      </p>
      <p className={`text-2xl font-black tabular-nums ${color}`}>{value}</p>
    </div>
  );
}

function KindGroup({
  label,
  hint,
  proposals,
  lookup,
  readOnly,
  busy,
  onAcceptAll,
  onDecide,
}: {
  label: string;
  hint: string;
  proposals: ReleaseProposal[];
  lookup: ReleaseLookup;
  readOnly: boolean;
  busy: string | null;
  onAcceptAll: (ps: ReleaseProposal[]) => void;
  onDecide: (
    p: ReleaseProposal,
    decision: "accept" | "reject",
    reason?: ReleaseReason,
  ) => void;
}) {
  const pending = proposals.filter((p) => p.state === "pending");
  const [open, setOpen] = useState(
    (pending.length > 0 && pending.length <= 12) ||
      proposals.some((p) => p.accepted_in_bank),
  );
  return (
    <section
      aria-label={label}
      className="rounded-2xl bg-white border border-[#1D6315]/5"
    >
      <div className="flex items-center gap-3 px-4 md:px-5 py-3.5">
        {/* eslint-disable-next-line no-restricted-syntax -- a full-width disclosure header, not an action button */}
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          className="flex-1 min-w-0 flex items-center gap-2 text-left"
        >
          <ChevronDown
            size={16}
            className={`shrink-0 text-[#1D6315]/40 transition-transform ${open ? "" : "-rotate-90"}`}
            aria-hidden
          />
          <span className="min-w-0">
            <span className="block text-sm font-black text-[#1D6315]">
              {label}{" "}
              <span className="text-[#1D6315]/40 tabular-nums">
                · {proposals.length}
              </span>
            </span>
            {hint && (
              <span className="block text-[11px] text-[#1D6315]/50 truncate">
                {hint}
              </span>
            )}
          </span>
        </button>
        {pending.length > 0 ? (
          !readOnly && (
            <Button
              size="sm"
              variant="tertiary"
              leadingIcon={<Check size={13} />}
              loading={busy === label}
              disabled={!!busy}
              onClick={() => onAcceptAll(pending)}
              aria-label={`Accept all ${pending.length} ${label.toLowerCase()}`}
            >
              Accept {pending.length}
            </Button>
          )
        ) : (
          <span className="text-[10px] font-black uppercase tracking-widest text-emerald-700">
            Done
          </span>
        )}
      </div>
      {open && (
        <ul className="border-t border-[#1D6315]/5 divide-y divide-[#1D6315]/5">
          {proposals.map((p) => (
            <ProposalRow
              key={p.id}
              proposal={p}
              lookup={lookup}
              readOnly={readOnly}
              busy={busy}
              onDecide={onDecide}
            />
          ))}
        </ul>
      )}
    </section>
  );
}

function ProposalRow({
  proposal,
  lookup,
  readOnly,
  busy,
  onDecide,
}: {
  proposal: ReleaseProposal;
  lookup: ReleaseLookup;
  readOnly: boolean;
  busy: string | null;
  onDecide: (
    p: ReleaseProposal,
    decision: "accept" | "reject",
    reason?: ReleaseReason,
  ) => void;
}) {
  const { title, detail } = summarize(proposal);
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState<ReleaseReason | "">("");
  const [showDetails, setShowDetails] = useState(false);
  const mine = busy === proposal.id;
  const fromBank = !!proposal.accepted_in_bank;

  return (
    <li className="px-4 md:px-5 py-3.5">
      <div className="flex items-start gap-3">
        <div className="flex-1 min-w-0">
          <p className="text-sm font-bold text-[#1D6315] leading-snug">
            {title}
          </p>
          {detail && (
            <p className="mt-0.5 text-xs text-[#1D6315]/60 leading-relaxed line-clamp-3">
              {detail}
            </p>
          )}
          {fromBank && (
            <p className="mt-0.5 text-[11px] font-bold text-emerald-700">
              Accepted in question review
            </p>
          )}
          {/* eslint-disable-next-line no-restricted-syntax -- an inline text disclosure, not an action button */}
          <button
            type="button"
            onClick={() => setShowDetails((s) => !s)}
            aria-expanded={showDetails}
            className="mt-1 inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-widest text-[#287624]/70 hover:text-[#287624]"
          >
            <ChevronDown
              size={12}
              className={`transition-transform ${showDetails ? "" : "-rotate-90"}`}
              aria-hidden
            />
            {showDetails ? "Hide details" : "Show details"}
          </button>
          {showDetails && (
            <ReleaseProposalDetails proposal={proposal} lookup={lookup} />
          )}
        </div>
        {proposal.state !== "pending" ? (
          <div className="shrink-0 flex items-center gap-1.5">
            {fromBank && !readOnly && !rejecting && (
              <Button
                size="sm"
                variant="tertiary"
                disabled={!!busy}
                onClick={() => setRejecting(true)}
                aria-label={`Reject ${title}`}
              >
                Reject
              </Button>
            )}
            <span
              className={`px-2.5 py-1 rounded-full text-[9px] font-black uppercase tracking-widest border ${
                proposal.state === "accepted"
                  ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                  : "bg-red-50 text-red-700 border-red-200"
              }`}
            >
              {proposal.state === "accepted" ? "Accepted" : "Rejected"}
            </span>
          </div>
        ) : (
          !readOnly &&
          !rejecting && (
            <div className="shrink-0 flex items-center gap-1.5">
              <Button
                size="sm"
                variant="tertiary"
                disabled={!!busy}
                onClick={() => setRejecting(true)}
                aria-label={`Reject ${title}`}
              >
                Reject
              </Button>
              <Button
                size="sm"
                leadingIcon={<Check size={13} />}
                loading={mine}
                disabled={!!busy && !mine}
                onClick={() => onDecide(proposal, "accept")}
                aria-label={`Accept ${title}`}
              >
                Accept
              </Button>
            </div>
          )
        )}
      </div>
      {rejecting && (proposal.state === "pending" || fromBank) && (
        <div className="mt-3 flex flex-col sm:flex-row sm:items-center gap-2 rounded-xl bg-red-50/60 border border-red-100 p-3">
          <label className="flex-1 flex items-center gap-2 text-xs font-bold text-[#1D6315]/70">
            Why?
            <select
              value={reason}
              onChange={(e) => setReason(e.target.value as ReleaseReason)}
              aria-label="Reason for rejecting"
              className="flex-1 rounded-lg border border-[#1D6315]/10 bg-white px-2 py-1.5 text-xs font-bold text-[#1D6315]"
            >
              <option value="">Pick a reason…</option>
              {REJECT_REASONS.map((r) => (
                <option key={r.code} value={r.code}>
                  {r.label}
                </option>
              ))}
            </select>
          </label>
          <div className="flex items-center gap-1.5">
            <Button
              size="sm"
              variant="tertiary"
              onClick={() => setRejecting(false)}
            >
              Cancel
            </Button>
            <Button
              size="sm"
              variant="destructiveSolid"
              disabled={!reason || !!busy}
              loading={mine}
              onClick={() =>
                onDecide(proposal, "reject", reason as ReleaseReason)
              }
            >
              Reject
            </Button>
          </div>
        </div>
      )}
    </li>
  );
}
