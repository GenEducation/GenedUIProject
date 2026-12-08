"use client";

import { useCallback, useMemo, useState, type KeyboardEvent } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, Check, CheckCircle2, Images, RotateCw, SkipForward, Smartphone, X } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import type { Subject } from "../../store/usePartnerStore";
import { StateChip } from "../StateMark";
import type {
  CandidateState,
  VisualDecisionOut,
  VisualReviewSummary,
} from "../../types/visuals";
import type { VisualCounts } from "../../hooks/useVisualsIndex";
import { useVisualsList } from "../../hooks/useVisualsList";
import { useRedrawList } from "../../hooks/useRedrawList";
import { useDevicePictures } from "../../hooks/useDevicePictures";
import { DEVICE_STATUS, needsFix, pictureAdvice } from "./deviceStatus";
import type { DevicePictureItem } from "../../types/sources";
import { VisualCard } from "./VisualCard";
import { RedrawList } from "./RedrawList";
import { RedrawTallyBar } from "./RedrawTallyBar";
import { VisualDetailPane } from "./VisualDetailPane";
import { Skeleton } from "../Skeleton";

interface VisualsModalProps {
  /** The registry row whose visuals to review; null keeps the popup closed. */
  subject: Subject | null;
  counts?: VisualCounts | null;
  /** The chapter's review tally (pictures and redraws); the bar is hidden without it. */
  summary?: VisualReviewSummary | null;
  /** Open on this tab (the "all redraws ready" notice opens on "redraws"). */
  initialTab?: Tab | null;
  onClose: () => void;
  /** A decision or new-version request landed: the registry refreshes its badges. */
  onChanged: () => void;
}

export type Tab = CandidateState | "redraws";

const TABS: { id: Tab; label: string; empty: string }[] = [
  {
    id: "pending",
    label: "To review",
    empty: "No visuals waiting for review.",
  },
  { id: "accepted", label: "Accepted", empty: "No accepted visuals yet." },
  { id: "rejected", label: "Rejected", empty: "No rejected visuals." },
  {
    id: "redraws",
    label: "Redraws",
    empty:
      "No redraws asked for. Reject a visual with “Make a new version” on to ask for one.",
  },
];

function initialTab(counts?: VisualCounts | null, wanted?: Tab | null): Tab {
  if (wanted) return wanted;
  if (!counts || counts.pending > 0) return "pending";
  return counts.accepted > 0 ? "accepted" : "rejected";
}

export function VisualsModal({
  subject,
  counts,
  summary,
  initialTab: wanted,
  onClose,
  onChanged,
}: VisualsModalProps) {
  return (
    <Modal
      open={!!subject}
      onClose={onClose}
      size="full"
      title={subject ? `Visuals for ${subject.title}` : "Visuals"}
      panelStyle={{ maxWidth: "min(1180px, 100%)", background: "#F7F4EA" }}
    >
      {/* Keyed so each row opens on a fresh tab/selection. */}
      {subject && (
        <VisualsModalBody
          key={subject.id}
          subject={subject}
          counts={counts}
          summary={summary}
          wanted={wanted}
          onClose={onClose}
          onChanged={onChanged}
        />
      )}
    </Modal>
  );
}

function VisualsModalBody({
  subject,
  counts,
  summary,
  wanted,
  onClose,
  onChanged,
}: Required<Pick<VisualsModalProps, "onClose" | "onChanged">> & {
  subject: Subject;
  counts?: VisualCounts | null;
  summary?: VisualReviewSummary | null;
  wanted?: Tab | null;
}) {
  const [tab, setTab] = useState<Tab>(() => initialTab(counts, wanted));
  const [selectedId, setSelectedId] = useState<string | null>(null);
  // Said once a reject asked for a redraw: the review moves on to the next visual, so the request would go unseen.
  const [notice, setNotice] = useState<string | null>(null);
  const redraws = useRedrawList(subject.source_id);
  const device = useDevicePictures(subject.source_id);
  /** Accepted pictures the device won't show yet that the partner can fix now (marked readable, re-cropped). */
  const toFix = device.items.filter(needsFix);
  /** A guided run through ``toFix``: the ids as it started, and how far it got. */
  const [run, setRun] = useState<{ ids: string[]; at: number } | null>(null);
  const [runDone, setRunDone] = useState(false);

  // The pending list is always loaded: it drives "next" after a decision, whatever tab is showing.
  const pending = useVisualsList(subject.source_id, "pending");
  const listed: CandidateState =
    tab === "pending" || tab === "redraws" ? "accepted" : tab;
  const other = useVisualsList(
    tab === "pending" || tab === "redraws" ? null : subject.source_id,
    listed,
  );
  const list = tab === "pending" ? pending : other;
  const activeTab = TABS.find((t) => t.id === tab)!;

  const nextPendingAfter = useCallback(
    (id: string | null): string | null => {
      const rest = pending.items.filter((v) => v.id !== id);
      if (!rest.length) return null;
      const idx = pending.items.findIndex((v) => v.id === id);
      return (idx === -1 ? rest[0] : (rest[idx] ?? rest[0])).id;
    },
    [pending.items],
  );

  const nextId = selectedId ? nextPendingAfter(selectedId) : null;
  const goNext = useMemo(
    () => (nextId ? () => setSelectedId(nextId) : null),
    [nextId],
  );

  const handleDecided = (id: string, result?: VisualDecisionOut) => {
    const next = nextPendingAfter(id);
    void pending.refresh();
    if (tab !== "pending" && tab !== "redraws") void other.refresh();
    void redraws.refresh();
    void device.refresh();
    onChanged();
    setNotice(
      result?.regeneration_id
        ? "Sent for a redraw. Follow it under Redraws; it keeps going if you close this."
        : null,
    );
    setSelectedId(next);
  };

  const refreshAll = () => {
    void pending.refresh();
    if (tab !== "pending" && tab !== "redraws") void other.refresh();
    void redraws.refresh();
    void device.refresh();
    onChanged();
  };

  const startRun = () => {
    const ids = toFix.map((p) => p.candidate_id);
    if (!ids.length) return;
    setRunDone(false);
    setRun({ ids, at: 0 });
    setSelectedId(ids[0]);
  };
  const advanceRun = () => {
    if (!run) return;
    const at = run.at + 1;
    if (at >= run.ids.length) {
      setRun(null);
      setSelectedId(null);
      setRunDone(true);
      refreshAll();
      return;
    }
    setRun({ ...run, at });
    setSelectedId(run.ids[at]);
  };
  const inRun = !!run && selectedId === run.ids[run.at];

  const showRedraws = () => {
    setSelectedId(null);
    setTab("redraws");
  };
  const tabCount = (id: Tab): number | undefined =>
    id === "redraws"
      ? (summary?.redraws.open ?? redraws.items.length) || undefined
      : counts?.[id];
  const loading = tab === "redraws" ? redraws.loading : list.loading;

  // Arrow keys, Home and End move between tabs (and select them), as a tablist does.
  const onTabKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const i = TABS.findIndex((t) => t.id === tab);
    const to =
      e.key === "ArrowRight"
        ? (i + 1) % TABS.length
        : e.key === "ArrowLeft"
          ? (i - 1 + TABS.length) % TABS.length
          : e.key === "Home"
            ? 0
            : e.key === "End"
              ? TABS.length - 1
              : -1;
    if (to === -1) return;
    e.preventDefault();
    setTab(TABS[to].id);
    document.getElementById(`visuals-tab-${TABS[to].id}`)?.focus();
  };

  return (
    <div className="flex flex-col min-h-full">
      {/* Header */}
      <header className="shrink-0 flex items-start gap-3 sm:gap-4 px-4 sm:px-5 md:px-7 pt-5 sm:pt-6 pb-4 bg-white border-b border-[#1D6315]/5">
        <div className="h-10 w-10 sm:h-11 sm:w-11 shrink-0 rounded-2xl bg-[#287624] text-white flex items-center justify-center">
          <Images size={20} />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-[10px] font-black uppercase tracking-widest text-[#1D6315]/40">
            Teaching visuals
          </p>
          <div className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1">
            <h2 className="min-w-0 text-lg md:text-xl font-black text-[#1D6315] tracking-tight truncate">
              {subject.title}
            </h2>
            <StateChip subject={subject} />
          </div>
          <p className="text-[11px] font-bold text-[#1D6315]/50 uppercase tracking-wider line-clamp-2 sm:truncate">
            {subject.book_title} · Ch {subject.chapter_ordinal} · Grade{" "}
            {subject.grade} · {subject.subject}
          </p>
        </div>
        <Button
          iconOnly
          variant="tertiary"
          aria-label="Refresh"
          onClick={refreshAll}
          disabled={loading}
        >
          <RotateCw size={16} className={loading ? "animate-spin" : ""} />
        </Button>
        <Button
          iconOnly
          variant="tertiary"
          aria-label="Close"
          onClick={onClose}
        >
          <X size={18} />
        </Button>
      </header>

      {notice && (
        <p
          role="status"
          className="mx-4 sm:mx-5 md:mx-7 mt-4 flex items-center gap-2 rounded-xl bg-[#E8F0CC] border border-[#287624]/15 px-3 py-2 text-xs font-bold text-[#287624]"
        >
          <CheckCircle2 size={14} className="shrink-0" aria-hidden />
          <span className="flex-1">{notice}</span>
          <Button size="sm" variant="tertiary" onClick={showRedraws}>
            Show redraws
          </Button>
          <Button
            iconOnly
            size="sm"
            variant="tertiary"
            aria-label="Dismiss"
            onClick={() => setNotice(null)}
          >
            <X size={13} />
          </Button>
        </p>
      )}

      <AnimatePresence mode="wait" initial={false}>
        {selectedId ? (
          <motion.div
            key="detail"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="flex-1 bg-white"
          >
            <VisualDetailPane
              key={selectedId}
              id={selectedId}
              deviceStrip={
                inRun ? (
                  <DeviceRunStrip
                    item={device.byId.get(selectedId)}
                    at={run!.at}
                    total={run!.ids.length}
                    onNext={advanceRun}
                  />
                ) : (
                  device.byId.get(selectedId) && <DeviceNote item={device.byId.get(selectedId)!} />
                )
              }
              onDeviceChanged={() => void device.refresh()}
              onBack={() => {
                setSelectedId(null);
                setRun(null);
                refreshAll();
              }}
              onOpen={setSelectedId}
              onDecided={handleDecided}
              onRecropped={(newId) => {
                refreshAll();
                // A re-crop is a new picture to review: the run steps aside for it.
                setRun(null);
                setSelectedId(newId);
              }}
              onNext={inRun ? null : goNext}
            />
          </motion.div>
        ) : (
          <motion.div
            key="list"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="flex-1 flex flex-col gap-4 px-4 sm:px-5 md:px-7 py-5"
          >
            {summary && (
              <RedrawTallyBar
                summary={summary}
                onShowRedraws={tab === "redraws" ? undefined : showRedraws}
                showLink={false}
                explainCounts
              />
            )}

            {toFix.length > 0 ? (
              <div
                role="status"
                className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-[12.5px] text-amber-900"
              >
                <Smartphone size={15} className="shrink-0" aria-hidden />
                <span className="min-w-0 flex-1">
                  <span className="font-black">
                    {toFix.length} accepted {toFix.length === 1 ? "picture won't" : "pictures won't"} show on the Zoovi
                    device yet.
                  </span>{" "}
                  <span className="text-amber-900/75">They still show in the app. Each one says what to do.</span>
                </span>
                <Button size="sm" variant="secondary" trailingIcon={<ArrowRight size={14} />} onClick={startRun}>
                  Fix {toFix.length === 1 ? "it" : "them"}
                </Button>
              </div>
            ) : (
              runDone && (
                <p
                  role="status"
                  className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-[12.5px] font-black text-emerald-800"
                >
                  <Check size={15} strokeWidth={3} aria-hidden /> Every accepted picture is on the Zoovi device, or being
                  made for it.
                </p>
              )
            )}

            {/* Tabs */}
            {/* A 2×2 block on a phone, where four labels with counts don't fit one row; one row, to the left, when there is room. */}
            <div
              role="tablist"
              aria-label="Visual state"
              onKeyDown={onTabKey}
              className="grid grid-cols-2 w-full gap-1 p-1 bg-white rounded-2xl border border-[#1D6315]/5 sm:flex sm:w-auto sm:self-start"
            >
              {TABS.map((t) => {
                const active = t.id === tab;
                const n = tabCount(t.id);
                return (
                  // eslint-disable-next-line no-restricted-syntax -- segmented tab, styled as part of the tablist
                  <button
                    key={t.id}
                    id={`visuals-tab-${t.id}`}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    aria-controls="visuals-tabpanel"
                    tabIndex={active ? 0 : -1}
                    onClick={() => setTab(t.id)}
                    className={`sm:flex-none whitespace-nowrap px-3 sm:px-3.5 py-2 sm:py-1.5 rounded-xl text-[11px] font-black uppercase tracking-wider sm:tracking-widest transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#287624] ${
                      active
                        ? "bg-[#287624] text-white"
                        : "text-[#1D6315]/65 hover:text-[#1D6315] hover:bg-[#287624]/5"
                    }`}
                  >
                    {t.label}
                    {n ? (
                      <span
                        className={`ml-1.5 tabular-nums ${active ? "text-white/80" : "text-[#1D6315]/65"}`}
                      >
                        {n}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>

            <div
              role="tabpanel"
              id="visuals-tabpanel"
              aria-labelledby={`visuals-tab-${tab}`}
              className="flex-1"
            >
              {tab === "redraws" ? (
                redraws.error && !redraws.items.length ? (
                  <div className="flex flex-col items-center gap-3 py-16 text-center">
                    <p className="text-sm font-bold text-[#1D6315]">
                      {redraws.error}
                    </p>
                    <Button
                      variant="outline"
                      onClick={() => void redraws.refresh()}
                    >
                      Try again
                    </Button>
                  </div>
                ) : redraws.loading && !redraws.items.length ? (
                  <div className="flex flex-col gap-2">
                    {Array.from({ length: 4 }).map((_, i) => (
                      <Skeleton key={i} className="h-20 w-full rounded-2xl" />
                    ))}
                  </div>
                ) : !redraws.items.length ? (
                  <EmptyState text={activeTab.empty} />
                ) : (
                  <RedrawList
                    items={redraws.items}
                    onOpen={setSelectedId}
                    onImageExpired={() => void redraws.refresh()}
                  />
                )
              ) : list.error && !list.items.length ? (
                <div className="flex flex-col items-center gap-3 py-16 text-center">
                  <p className="text-sm font-bold text-[#1D6315]">
                    {list.error}
                  </p>
                  <Button variant="outline" onClick={() => void list.refresh()}>
                    Try again
                  </Button>
                </div>
              ) : list.loading && !list.items.length ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {Array.from({ length: 6 }).map((_, i) => (
                    <div
                      key={i}
                      className="bg-white rounded-2xl overflow-hidden"
                    >
                      <Skeleton className="aspect-[4/3] w-full rounded-none" />
                      <div className="p-4 flex flex-col gap-2">
                        <Skeleton className="h-4 w-3/4" />
                        <Skeleton className="h-3 w-1/2" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : !list.items.length ? (
                <EmptyState text={activeTab.empty} />
              ) : (
                <>
                  {(() => {
                    // Accepted pictures: what reaches the device first, then what needs a fix for it.
                    const fixFirst = tab === "accepted" ? list.items.filter((v) => {
                      const d = device.byId.get(v.id);
                      return !!d && needsFix(d);
                    }) : [];
                    const fine = list.items.filter((v) => !fixFirst.includes(v));
                    const grid = (items: typeof list.items, offset: number) => (
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                        {items.map((visual, i) => (
                          <VisualCard
                            key={visual.id}
                            visual={visual}
                            index={offset + i}
                            onOpen={setSelectedId}
                            onImageExpired={() => void list.refresh()}
                            device={tab === "accepted" ? device.byId.get(visual.id) : undefined}
                          />
                        ))}
                      </div>
                    );
                    return (
                      <>
                        {grid(fine, 0)}
                        {fixFirst.length > 0 && (
                          <>
                            <p className="mt-6 mb-3 flex items-center gap-1.5 text-[11.5px] font-black uppercase tracking-[0.12em] text-amber-800">
                              <Smartphone size={13} aria-hidden /> Needs a fix for the device · {fixFirst.length}
                            </p>
                            {grid(fixFirst, fine.length)}
                          </>
                        )}
                      </>
                    );
                  })()}
                  {list.hasMore && (
                    <div className="flex justify-center pt-5">
                      <Button
                        variant="outline"
                        loading={list.loading}
                        onClick={() => void list.loadMore()}
                      >
                        Load more
                      </Button>
                    </div>
                  )}
                </>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/** Above an accepted picture: where it stands on the Zoovi device, and what to do if it won't show there. */
function DeviceNote({ item }: { item: DevicePictureItem }) {
  const status = DEVICE_STATUS[item.status];
  return (
    <div
      className={`flex flex-wrap items-center gap-2 rounded-2xl border px-4 py-2.5 text-[12.5px] ${
        needsFix(item) ? "border-amber-200 bg-amber-50 text-amber-900" : "border-[#1D6315]/8 bg-[#F7F4EA] text-[#1D6315]/70"
      }`}
    >
      <Smartphone size={14} aria-hidden className="shrink-0" />
      <span className="font-black">{status.label}.</span>
      <span>{pictureAdvice(item)}</span>
    </div>
  );
}

/** The device-fix run's line on top of the picture: which fix this is, what to do, and the way on. */
function DeviceRunStrip({
  item,
  at,
  total,
  onNext,
}: {
  item?: DevicePictureItem;
  at: number;
  total: number;
  onNext: () => void;
}) {
  const fixed = !!item && !needsFix(item);
  const last = at + 1 >= total;
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-[12.5px] text-amber-900">
      <Smartphone size={15} className="shrink-0" aria-hidden />
      <span className="font-black tabular-nums">
        Device fix {at + 1} of {total}
      </span>
      <span className="min-w-0 flex-1">
        {fixed ? (
          <span className="inline-flex items-center gap-1 font-black text-emerald-700">
            <Check size={13} strokeWidth={3} aria-hidden /> Done. {pictureAdvice(item!)}
          </span>
        ) : item ? (
          pictureAdvice(item)
        ) : (
          "Checking where it stands on the device…"
        )}
      </span>
      <Button
        size="sm"
        variant={fixed ? "primary" : "tertiary"}
        leadingIcon={fixed ? undefined : <SkipForward size={14} />}
        trailingIcon={fixed ? <ArrowRight size={14} /> : undefined}
        onClick={onNext}
      >
        {fixed ? (last ? "Finish" : "Next fix") : last ? "Skip and finish" : "Skip for now"}
      </Button>
    </div>
  );
}

function EmptyState({ text }: { text: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-20 text-center">
      <div className="h-14 w-14 rounded-2xl bg-white border border-[#1D6315]/5 flex items-center justify-center text-[#1D6315]/25">
        <Images size={24} strokeWidth={1.5} />
      </div>
      <p className="text-sm font-bold text-[#1D6315]/60">{text}</p>
    </div>
  );
}
