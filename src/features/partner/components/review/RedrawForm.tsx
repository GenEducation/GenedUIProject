"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import type { LessonPicture } from "../../hooks/useLessonPictures";
import { visualsService } from "../../services/visualsService";
import { REASON_LABELS, type ReasonCode } from "../../types/visuals";
import { ReasonFields } from "../visuals/ReasonFields";

/** What is wrong with a picture and what the new one should show. After a failed try it starts from what was asked before. */
export function RedrawForm({
  picture,
  busy,
  onSend,
  onCancel,
}: {
  picture: LessonPicture;
  busy: boolean;
  onSend: (reasons: ReasonCode[], note: string | null) => void;
  onCancel: () => void;
}) {
  const [reasons, setReasons] = useState<ReasonCode[]>([]);
  const [note, setNote] = useState("");
  const [tried, setTried] = useState(false);
  const again = picture.redraw?.state === "failed" ? picture.id : null;
  useEffect(() => {
    if (!again) return;
    let cancelled = false;
    visualsService
      .getCandidate(again)
      .then(({ decision }) => {
        if (cancelled || !decision) return;
        // What was typed while this was read stays.
        setReasons((now) => (now.length > 0 ? now : decision.reason_codes.filter((c): c is ReasonCode => c in REASON_LABELS)));
        setNote((now) => now || (decision.note ?? ""));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [again]);

  const send = () => {
    setTried(true);
    if (reasons.length > 0 && !busy) onSend(reasons, note.trim() || null);
  };
  return (
    <div className="mt-3">
      <ReasonFields
        reasons={reasons}
        onReasonsChange={setReasons}
        note={note}
        onNoteChange={setNote}
        onSubmit={send}
        missingReason={tried && reasons.length === 0}
      />
      <div className="mt-3 flex justify-end gap-2">
        <Button size="sm" variant="tertiary" disabled={busy} onClick={onCancel}>
          Cancel
        </Button>
        <Button size="sm" loading={busy} disabled={reasons.length === 0} onClick={send}>
          Redraw it
        </Button>
      </div>
    </div>
  );
}
