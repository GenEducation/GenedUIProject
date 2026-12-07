import { useState } from "react";
import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { asError } from "@/utils/errors";
import { sourcesService } from "../services/sourcesService";
import { usePartnerStore } from "../store/usePartnerStore";
import type { GenedProblem } from "../types/sources";

/**
 * Question authoring failed on GenEd's side after its automatic retries (backend `gened_problem.kind = "authoring"`): the
 * partner's work is saved and GenEd has been told. Try again queues the authoring again (the bank's refill request; a
 * chapter-level problem has no part, so it retries the chapter's own authoring).
 */
export function AuthoringProblemNotice({
  sourceId,
  problem,
  onRetried,
}: {
  sourceId: string;
  problem: GenedProblem;
  /** The retry was queued; the caller reloads what it shows. */
  onRetried?: () => void;
}) {
  const fetchSubjects = usePartnerStore((s) => s.fetchSubjects);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function tryAgain() {
    setBusy(true);
    setError(null);
    try {
      await sourcesService.refillPart(sourceId, problem.section_key ?? null);
      await fetchSubjects({ background: true });
      onRetried?.();
    } catch (e) {
      setError(asError(e).message || "Couldn't queue it again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      role="alert"
      aria-label="GenEd had a problem"
      className="flex flex-wrap items-start justify-between gap-2 rounded-xl border border-red-200 bg-red-50/70 p-3"
    >
      <div className="flex min-w-0 items-start gap-2">
        <AlertTriangle
          size={14}
          aria-hidden
          className="mt-0.5 shrink-0 text-red-600"
        />
        <div className="min-w-0">
          <p className="text-sm font-black text-[#1D6315]">
            GenEd had a problem preparing questions
          </p>
          <p className="text-[11px] text-[#1D6315]/70">
            Preparing questions failed after {problem.attempts} tries. Your work
            is saved and GenEd has been told. You can try again.
          </p>
          {error && (
            <p className="mt-1 text-[11px] font-medium text-red-600">{error}</p>
          )}
        </div>
      </div>
      <Button size="sm" pill loading={busy} onClick={() => void tryAgain()}>
        Try again
      </Button>
    </div>
  );
}
