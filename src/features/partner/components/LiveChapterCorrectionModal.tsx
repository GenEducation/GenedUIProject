"use client";

import { motion, AnimatePresence } from "framer-motion";
import { ListChecks, PencilLine, Upload } from "lucide-react";
import { Button } from "@/components/ui/Button";
import type { Subject } from "../store/usePartnerStore";

interface LiveChapterCorrectionModalProps {
  subject: Subject | null;
  onClose: () => void;
  onOutcomes: (subject: Subject) => void;
  onTitle: (subject: Subject) => void;
  onUpload: (subject: Subject) => void;
}

/** Correct a chapter that is live. Nothing here touches what learners see: the live chapter keeps serving them while
 * the correction runs, and only publishing the replacement moves them (backend `gened_learning.plan_migration`). */
export function LiveChapterCorrectionModal({
  subject,
  onClose,
  onOutcomes,
  onTitle,
  onUpload,
}: LiveChapterCorrectionModalProps) {
  if (!subject) return null;
  return (
    <AnimatePresence>
      <motion.div
        key="backdrop"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="fixed inset-0 bg-black/40 backdrop-blur-[2px] z-[100]"
      />
      <motion.div
        key="dialog"
        role="dialog"
        aria-label="Correct this chapter"
        initial={{ opacity: 0, scale: 0.95, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 20 }}
        className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-md bg-white rounded-[2rem] shadow-2xl z-[101] p-8"
      >
        <h3 className="text-xl font-bold text-[#1D6315] mb-2">
          Correct this chapter
        </h3>
        <p
          className="text-sm text-[#1D6315]/70 leading-relaxed mb-5"
          data-testid="live-correction-copy"
        >
          Learners keep studying the live chapter and keep their progress while
          you correct it. When you publish the corrected chapter they move to it
          and carry on: steps that did not change stay finished, and changed
          steps are done again.
        </p>
        <div className="flex flex-col gap-3 mb-5">
          <Button
            variant="outline"
            leadingIcon={<ListChecks size={16} />}
            onClick={() => {
              onClose();
              onOutcomes(subject);
            }}
          >
            Change the learning outcomes
          </Button>
          <Button
            variant="outline"
            leadingIcon={<PencilLine size={16} />}
            onClick={() => {
              onClose();
              onTitle(subject);
            }}
          >
            Correct the chapter&apos;s title
          </Button>
          <Button
            variant="outline"
            leadingIcon={<Upload size={16} />}
            onClick={() => {
              onClose();
              onUpload(subject);
            }}
          >
            Upload the chapter again
          </Button>
        </div>
        <Button
          variant="outline"
          size="lg"
          className="w-full"
          onClick={onClose}
        >
          Cancel
        </Button>
      </motion.div>
    </AnimatePresence>
  );
}
