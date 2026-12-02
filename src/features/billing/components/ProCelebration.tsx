"use client";

import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { MomentArt } from "@/components/shared/MomentArt";
import { useStudentStore } from "@/features/student/store/useStudentStore";
import { STUDENT_COLORS as C } from "@/features/student/theme/colors";
import { PRO_UNLOCK_ART } from "@/features/student/theme/momentArt";
import { titleCase } from "@/features/student/utils/displayName";
import { formatDateDisplay } from "@/utils/datetime";
import { useProCelebration } from "../proCelebrationStore";

/**
 * The moment a student goes Pro: the Go Pro card's padlock unlocks (the key turns, the lime shackle swings open,
 * sparkles burst), once, as the pop-up opens. Mounted in the student layout; raised by useRazorpay on a verified
 * payment.
 */
export function ProCelebration() {
  const { open, expiresAt, close } = useProCelebration();
  const tutor = titleCase(useStudentStore((s) => s.studentProfile?.ai_name) || "Zoovi");
  const until = formatDateDisplay(expiresAt, "medium");

  return (
    <Modal
      open={open}
      onClose={close}
      size="sm"
      title="You're Pro!"
      panelStyle={{ background: C.card, border: `1px solid ${C.border}` }}
    >
      {open && (
        <>
          <div className="flex flex-col items-center text-center" style={{ padding: "22px 28px 18px" }}>
            <MomentArt art={PRO_UNLOCK_ART} width={190} shadow={false} className="mb-1" />
            <p className="m-0 text-[12px] font-bold uppercase tracking-[0.16em]" style={{ color: C.ink }}>
              Zoovi Pro
            </p>
            {/* Visual only: Modal's `title` is the dialog's accessible name. */}
            <p aria-hidden="true" className="m-0 mt-1 font-extrabold" style={{ color: C.text, fontFamily: "var(--font-display)", fontSize: 26 }}>
              You&apos;re Pro!
            </p>
            <p className="mt-2 mb-0 max-w-[290px]" style={{ color: C.textMid, fontSize: 14, lineHeight: 1.55 }}>
              No more daily limits. Learn with {tutor} as much as you like
              {until ? <>, until <strong style={{ color: C.text }}>{until}</strong>.</> : "."}
            </p>
          </div>
          <div style={{ padding: "0 28px 26px" }}>
            <Button variant="primary" size="lg" fullWidth onClick={close}>
              Start learning
            </Button>
          </div>
        </>
      )}
    </Modal>
  );
}
