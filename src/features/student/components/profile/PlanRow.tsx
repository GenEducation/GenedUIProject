"use client";

import { useState } from "react";
import { UpgradeButton } from "@/features/billing/UpgradeButton";
import { MomentArt } from "@/components/shared/MomentArt";
import { formatDateDisplay } from "@/utils/datetime";
import { useStudentStore } from "../../store/useStudentStore";
import { getStudentDisplayName } from "../../utils/displayName";
import { PRO_LOCK_ART } from "../../theme/momentArt";

/**
 * Your plan, on Me: Free with the way to unlock Pro (the dock carries it too), or Pro and until when.
 */
export function PlanRow() {
  const p = useStudentStore((s) => s.studentProfile);
  const [error, setError] = useState<string | null>(null);
  if (!p?.user_id) return null;
  const pro = p.plan === "PRO";
  const until = formatDateDisplay(p.plan_expires_at, "medium");

  return (
    <section
      aria-label="Your plan"
      className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-3 rounded-[var(--radius-card)] border border-[var(--surface-border)] bg-white px-5 py-4 sm:px-7"
    >
      <div aria-hidden className="h-11 w-11 flex-none">
        <MomentArt art={PRO_LOCK_ART} width={44} shadow={false} />
      </div>
      <div className="min-w-0 flex-1">
        <p className="m-0 text-[15px] font-extrabold text-[var(--ink)]">{pro ? "Zoovi Pro" : "Free plan"}</p>
        <p className="m-0 mt-0.5 text-[13px] text-[var(--text-mid)]">
          {pro ? (until ? `No daily limits, until ${until}.` : "No daily limits.") : "Daily limits apply. Pro takes them away."}
        </p>
        {error && <p role="alert" className="m-0 mt-1 text-[12px] text-danger-ink">{error}</p>}
      </div>
      {!pro && (
        <UpgradeButton
          appearance="pill"
          userId={p.user_id}
          userName={getStudentDisplayName(p)}
          userEmail={p.email}
          billingCycle="monthly"
          onError={(m) => setError(m || "Payment couldn't start. Try again in a moment.")}
          className="w-full sm:w-auto sm:px-7"
        />
      )}
    </section>
  );
}
