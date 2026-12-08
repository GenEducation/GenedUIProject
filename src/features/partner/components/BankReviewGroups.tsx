"use client";

import { CheckCheck, ChevronRight } from "lucide-react";
import type React from "react";

import { Button } from "@/components/ui/Button";
import type { BankReviewPart } from "../types/sources";

/**
 * One lesson part's questions to decide, grouped concept -> obligation: GenEd's recommended set first (one per independent
 * family), surplus and near-duplicates collapsed. "Accept recommended" reuses the bulk accept; a short part offers
 * "Prepare more" / "Write my own" (partner-first redesign, slice 10).
 */
export function BankReviewGroups({
  part,
  pending,
  renderCard,
  accepting,
  onAcceptRecommended,
  onPrepareMore,
  onWriteOwn,
}: {
  part: BankReviewPart;
  pending: Set<string>;
  renderCard: (id: string) => React.ReactNode;
  accepting: boolean;
  onAcceptRecommended: () => void;
  onPrepareMore: () => void;
  onWriteOwn: () => void;
}) {
  const recommended = part.recommended_to_accept.length;
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        {recommended > 0 && (
          <Button
            size="sm"
            variant="primary"
            leadingIcon={<CheckCheck size={14} />}
            loading={accepting}
            onClick={onAcceptRecommended}
          >
            Accept recommended ({recommended})
          </Button>
        )}
        {part.short.length > 0 && (
          <>
            <Button size="sm" variant="secondary" onClick={onPrepareMore}>
              Prepare more
            </Button>
            <Button size="sm" variant="tertiary" onClick={onWriteOwn}>
              Write my own
            </Button>
          </>
        )}
      </div>
      {part.short.length > 0 && (
        <p className="text-xs font-bold text-amber-800">
          Still short: {part.short.map((s) => s.statement).join("; ")}
        </p>
      )}
      {part.concepts.map((c) => (
        <section key={c.concept_key} className="flex flex-col gap-2">
          <h5 className="text-sm font-black text-[#1D6315]">{c.title}</h5>
          {c.obligations.map((o) => {
            const rec = o.recommended.filter((id) => pending.has(id));
            const extra = [...o.surplus, ...o.near_duplicates].filter((id) =>
              pending.has(id),
            );
            if (rec.length === 0 && extra.length === 0) return null;
            return (
              <div key={o.obligation_key} className="flex flex-col gap-2">
                <p className="text-xs text-[#1D6315]/60">
                  {o.statement}
                  {o.covered ? " · covered" : ""}
                </p>
                {rec.map((id) => (
                  <div key={id}>{renderCard(id)}</div>
                ))}
                {extra.length > 0 && (
                  <details className="group">
                    <summary className="flex cursor-pointer list-none items-center gap-1 text-xs font-bold text-[#1D6315]/60 [&::-webkit-details-marker]:hidden">
                      <ChevronRight
                        size={13}
                        className="transition-transform group-open:rotate-90"
                        aria-hidden
                      />
                      {extra.length} more (extra or similar)
                    </summary>
                    <div className="mt-2 flex flex-col gap-2">
                      {extra.map((id) => (
                        <div key={id}>{renderCard(id)}</div>
                      ))}
                    </div>
                  </details>
                )}
              </div>
            );
          })}
        </section>
      ))}
    </div>
  );
}
