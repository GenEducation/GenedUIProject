"use client";

import { Modal } from "@/components/ui/Modal";
import { ReviewWorkspace } from "./review/ReviewWorkspace";
import type { Subject } from "../store/usePartnerStore";

export { addedProblem, answerOf, fromPrinted } from "./review/forms";

interface SourceAuthoringModalProps {
  /** The chapter whose questions to review; null keeps the popup closed. */
  subject: Subject | null;
  onClose: () => void;
  /** Something was saved or approved: the registry refreshes. */
  onSaved: () => void;
  /** The step to open first (a device gap from Review & publish); otherwise the first that needs the partner. */
  initialStep?: string | null;
}

/** Review questions: every decision a chapter needs before it can be built, step by step (see ``review/``). */
export function SourceAuthoringModal({ subject, onClose, onSaved, initialStep = null }: SourceAuthoringModalProps) {
  return (
    <Modal
      open={!!subject}
      onClose={onClose}
      size="full"
      title={subject ? `Review questions for ${subject.title}` : "Review questions"}
      panelStyle={{ maxWidth: "min(1180px, 100%)", background: "#F7F4EA" }}
    >
      {/* Keyed so each chapter starts from its own saved work. */}
      {subject && (
        <ReviewWorkspace
          key={subject.source_id}
          sourceId={subject.source_id}
          title={subject.title}
          onClose={onClose}
          onSaved={onSaved}
          initialStep={initialStep}
        />
      )}
    </Modal>
  );
}
