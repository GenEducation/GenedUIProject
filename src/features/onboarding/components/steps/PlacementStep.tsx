"use client";

import { Loader2 } from "lucide-react";
import { PlacementContent } from "@/features/placement/components/PlacementContent";
import { usePlacementStore } from "@/features/placement/store/usePlacementStore";

/**
 * "Find your level": the placement test inside the trail. Mandatory, so there's nothing here that leaves it; the
 * server resumes an attempt wherever it stopped. While the status call is out, a quiet line holds the card's place.
 */
export function PlacementStep({ studentId, titleId }: { studentId: string; titleId: string }) {
  const phase = usePlacementStore((s) => s.phase);
  const subjects = usePlacementStore((s) => s.subjects);
  if (phase === "idle" || phase === "checking") {
    return (
      <div className="flex flex-col items-center justify-center gap-3 px-6 py-16 text-center">
        <Loader2 size={22} className="animate-spin text-[var(--primary)]" aria-hidden />
        <p id={titleId} className="m-0 text-[14px] text-[var(--text-mid)]">Getting your test ready…</p>
      </div>
    );
  }
  return (
    <div className="flex min-h-0 flex-1 flex-col" aria-labelledby={titleId}>
      <span id={titleId} className="sr-only">Find your level</span>
      <PlacementContent studentId={studentId} subjects={subjects} />
    </div>
  );
}
