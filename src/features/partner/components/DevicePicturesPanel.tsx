"use client";

import { useState } from "react";
import { CheckCircle2, ExternalLink, Eye, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { asError } from "@/utils/errors";
import { visualsService } from "../services/visualsService";
import { DeviceReadableMark } from "./visuals/DeviceReadableMark";
import type { DevicePictureItem, DevicePictureTally } from "../types/sources";
import type { VisualDetail } from "../types/visuals";

/**
 * The device review's pictures: each accepted picture that has no device image yet, with the visual review's own fixes. A
 * textbook crop nobody marked readable opens here at the device's size (the visual review's `DeviceReadableMark`); a picture
 * the worker could not make, or one still being made, opens the visual review for a re-crop or a redraw.
 */

const chip =
  "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-black";

const STATUS: Record<
  DevicePictureItem["status"],
  { label: string; tone: string }
> = {
  not_marked: {
    label: "Not marked readable",
    tone: "bg-amber-50 text-amber-800",
  },
  refused: { label: "Could not be made", tone: "bg-red-50 text-red-700" },
  waiting: { label: "Being made", tone: "bg-[#1D6315]/5 text-[#1D6315]/60" },
  ready: { label: "Ready", tone: "bg-emerald-50 text-emerald-700" },
};

const PROBLEM: Record<string, string> = {
  text_too_small:
    "its text is too small on the device: try a tighter crop or a redraw",
  code_unavailable: "its drawing could not be found: ask for a redraw",
  image_unavailable: "its image could not be found: re-crop it",
  render: "it could not be drawn for the device: ask for a redraw",
};

const ORDER: DevicePictureItem["status"][] = [
  "not_marked",
  "refused",
  "waiting",
  "ready",
];

export function DevicePicturesPanel({
  pictures,
  onChanged,
  onOpenVisuals,
}: {
  pictures: DevicePictureTally;
  onChanged: () => void;
  /** Opens the chapter's visual review, where re-crops and redraws are made. */
  onOpenVisuals?: () => void;
}) {
  const items = [...(pictures.items ?? [])].sort(
    (a, b) => ORDER.indexOf(a.status) - ORDER.indexOf(b.status),
  );
  if (items.length === 0)
    return (
      <p className="rounded-2xl bg-white p-4 text-sm text-[#1D6315]/60">
        No accepted pictures yet.
      </p>
    );
  const open = items.filter((p) => p.status !== "ready");
  return (
    <div className="flex flex-col gap-2.5">
      {open.length === 0 && (
        <p className="flex items-center gap-1.5 rounded-2xl bg-white p-4 text-sm text-emerald-700">
          <CheckCircle2 size={15} aria-hidden /> Every accepted picture has a
          device version.
        </p>
      )}
      {items.map((p) => (
        <PictureRow
          key={p.candidate_id}
          item={p}
          onChanged={onChanged}
          onOpenVisuals={onOpenVisuals}
        />
      ))}
    </div>
  );
}

function PictureRow({
  item,
  onChanged,
  onOpenVisuals,
}: {
  item: DevicePictureItem;
  onChanged: () => void;
  onOpenVisuals?: () => void;
}) {
  const [detail, setDetail] = useState<VisualDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const status = STATUS[item.status];

  const check = async () => {
    setLoading(true);
    setError(null);
    try {
      setDetail(await visualsService.getCandidate(item.candidate_id));
    } catch (e) {
      setError(asError(e).message || "The picture could not be loaded.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <article
      aria-label={item.title}
      className="flex flex-col gap-2 rounded-2xl border border-[#1D6315]/10 bg-white p-4"
    >
      <div className="flex flex-wrap items-center gap-1.5">
        <span className={`${chip} ${status.tone}`}>{status.label}</span>
        <span className={`${chip} bg-[#1D6315]/5 text-[#1D6315]/60`}>
          {item.origin === "textbook_crop" ? "Textbook crop" : "Drawn"}
        </span>
        <p className="flex-1 text-sm font-bold text-[#1D6315]">{item.title}</p>
      </div>
      {item.problems.map((code) => (
        <p key={code} className="text-xs text-red-700">
          {PROBLEM[code] ?? code}
        </p>
      ))}
      {item.status === "waiting" && (
        <p className="text-xs text-[#1D6315]/60">
          The worker makes device pictures shortly after a picture is accepted
          or marked readable.
        </p>
      )}
      {error && (
        <p role="alert" className="text-xs text-red-700">
          {error}
        </p>
      )}
      {detail ? (
        <DeviceReadableMark detail={detail} onMarked={onChanged} />
      ) : (
        item.status !== "ready" && (
          <div className="flex flex-wrap gap-2">
            {item.status === "not_marked" && (
              <Button
                size="sm"
                variant="outline"
                leadingIcon={
                  loading ? (
                    <Loader2 size={14} className="animate-spin" />
                  ) : (
                    <Eye size={14} />
                  )
                }
                disabled={loading}
                onClick={check}
              >
                Check at device size
              </Button>
            )}
            {onOpenVisuals && item.status !== "not_marked" && (
              <Button
                size="sm"
                variant="outline"
                leadingIcon={<ExternalLink size={14} />}
                onClick={onOpenVisuals}
              >
                Re-crop or redraw in visual review
              </Button>
            )}
          </div>
        )
      )}
    </article>
  );
}
