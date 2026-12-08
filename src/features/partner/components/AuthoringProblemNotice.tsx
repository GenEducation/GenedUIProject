import { AlertTriangle } from "lucide-react";
import { GENED_PROBLEM_COPY } from "../utils/partnerLifecycle";

/**
 * Question authoring hit a problem on GenEd's side (`gened_problem.kind = "authoring"`). It continues by itself and the
 * partner's work is saved: there is nothing to press.
 */
export function AuthoringProblemNotice() {
  return (
    <div
      role="status"
      className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-3"
    >
      <AlertTriangle
        size={16}
        aria-hidden
        className="mt-0.5 shrink-0 text-amber-600"
      />
      <div className="min-w-0">
        <p className="text-sm font-black text-[#1D6315]">GenEd problem</p>
        <p className="text-[11px] text-[#1D6315]/70">{GENED_PROBLEM_COPY}</p>
      </div>
    </div>
  );
}
