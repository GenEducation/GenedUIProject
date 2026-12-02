"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { MomentArt } from "@/components/shared/MomentArt";
import { useStudentStore } from "@/features/student/store/useStudentStore";
import { STUDENT_COLORS as C } from "@/features/student/theme/colors";
import { titleCase } from "@/features/student/utils/displayName";
import { useOnboardingStore } from "../store/useOnboardingStore";
import { useIsOnboarding } from "../useOnboardingStep";
import { hintFor } from "./pageHints";

const CARD_W = 300;
const GAP = 12;
/** Let the page's own entrance play first. */
const SHOW_AFTER_MS = 900;
const PHONE = "(max-width: 639px)";

/** Another dialog is up (streak, parent invite, a picker…): a hint never competes with one. */
const dialogOpen = () => !!document.querySelector('[role="dialog"][aria-modal="true"]');

type Spot = { top: number; left: number; side: "below" | "above"; arrowX: number } | "sheet";

/**
 * The first-visit hint for the current page (pageHints.ts): a small paper card beside the thing it's about. It doesn't
 * dim the page, block anything or take the student anywhere; closing it ("Got it" or ×) puts it away for good. One
 * per page, only after onboarding, never while a dialog is open. On a phone it rests at the bottom edge instead.
 */
export function PageHint() {
  const pathname = usePathname() ?? "";
  const reduce = useReducedMotion();
  const profile = useStudentStore((s) => s.studentProfile);
  const userId = profile?.user_id;
  const onboarding = useIsOnboarding();
  const seen = useOnboardingStore((s) => (userId ? s.users[userId]?.hintsSeen : undefined));
  const dismissHint = useOnboardingStore((s) => s.dismissHint);

  const hint = hintFor(pathname);
  const eligible = !!userId && !onboarding && !!hint && !(seen ?? []).includes(hint.id);

  const [target, setTarget] = useState<HTMLElement | null>(null);
  const [blocked, setBlocked] = useState(false);
  const [spot, setSpot] = useState<Spot | null>(null);
  const cardRef = useRef<HTMLDivElement>(null);

  // Wait for the page to draw its target (it may still be loading) and for the student to have it in view (a hint
  // about something below the fold waits until they scroll to it), then a beat for the page's entrance.
  useEffect(() => {
    setTarget(null);
    setSpot(null);
    if (!eligible || !hint) return;
    let timer: number | undefined;
    let io: IntersectionObserver | undefined;
    const watch = (el: HTMLElement) => {
      if (typeof IntersectionObserver === "undefined") {
        timer = window.setTimeout(() => setTarget(el), SHOW_AFTER_MS);
        return;
      }
      io = new IntersectionObserver((entries) => {
        if (entries.some((e) => e.intersectionRatio >= 0.6)) {
          io?.disconnect();
          timer = window.setTimeout(() => setTarget(el), SHOW_AFTER_MS);
        }
      }, { threshold: [0, 0.6, 1] });
      io.observe(el);
    };
    const find = () => {
      const el = document.querySelector<HTMLElement>(hint.target);
      return el && el.getBoundingClientRect().height > 0 ? el : null;
    };
    const first = find();
    if (first) {
      watch(first);
      return () => { io?.disconnect(); window.clearTimeout(timer); };
    }
    const poll = window.setInterval(() => {
      const el = find();
      if (el) { window.clearInterval(poll); watch(el); }
    }, 400);
    return () => { window.clearInterval(poll); io?.disconnect(); window.clearTimeout(timer); };
  }, [eligible, hint]);

  // Step aside while any dialog is up.
  useEffect(() => {
    if (!target) return;
    const check = () => setBlocked(dialogOpen());
    check();
    const obs = new MutationObserver(check);
    obs.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["aria-modal"] });
    return () => obs.disconnect();
  }, [target]);

  const place = useCallback(() => {
    if (!target) return;
    if (window.matchMedia(PHONE).matches) return setSpot("sheet");
    const r = target.getBoundingClientRect();
    const h = cardRef.current?.offsetHeight ?? 170;
    const below = r.bottom + GAP + h <= window.innerHeight - 8 || r.top - GAP - h < 8;
    const anchorX = r.left + Math.min(r.width / 2, 140);
    const left = Math.max(12, Math.min(anchorX - 40, window.innerWidth - CARD_W - 12));
    setSpot({
      top: below ? r.bottom + GAP : r.top - GAP - h,
      left,
      side: below ? "below" : "above",
      arrowX: Math.max(20, Math.min(anchorX - left, CARD_W - 20)),
    });
  }, [target]);

  useLayoutEffect(() => {
    if (!target) return;
    place();
    const onMove = () => requestAnimationFrame(place);
    window.addEventListener("resize", onMove);
    window.addEventListener("scroll", onMove, true);
    return () => {
      window.removeEventListener("resize", onMove);
      window.removeEventListener("scroll", onMove, true);
    };
  }, [target, place]);

  const show = eligible && !!target && !!spot && !blocked;
  const tutor = titleCase(profile?.ai_name || "Zoovi");
  const fill = (text: string) => text.replace(/\{tutor\}/g, tutor);
  const close = () => { if (userId && hint) dismissHint(userId, hint.id); };

  const sheet = spot === "sheet";
  const pos = spot && spot !== "sheet" ? spot : null;

  return (
    <AnimatePresence>
      {show && hint && (
        <motion.div
          ref={cardRef}
          key={hint.id}
          role="note"
          aria-label={hint.title}
          initial={reduce ? { opacity: 0 } : { opacity: 0, y: pos?.side === "above" ? -8 : 8, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, scale: 0.97, transition: { duration: 0.18 } }}
          transition={{ type: "spring", stiffness: 380, damping: 30 }}
          // On a phone the sheet rests just above the student nav dock (StudentNav: 70px tall, 12px up, 20px from sm),
          // not on top of it; from lg there is no dock.
          className={`fixed z-[80] ${
            sheet
              ? "inset-x-3 bottom-[calc(92px+env(safe-area-inset-bottom))] sm:bottom-[calc(100px+env(safe-area-inset-bottom))] lg:bottom-3"
              : ""
          }`}
          style={pos ? { top: pos.top, left: pos.left, width: CARD_W } : undefined}
        >
          <div
            className="relative rounded-[20px] p-4 pr-10"
            style={{ background: C.card, border: `1px solid ${C.border}`, boxShadow: "0 18px 44px -20px rgb(29 99 21 / 0.45)" }}
          >
            {pos && (
              <span
                aria-hidden
                className="absolute h-3 w-3 rotate-45"
                style={{
                  left: pos.arrowX - 6,
                  background: C.card,
                  ...(pos.side === "below"
                    ? { top: -6.5, borderLeft: `1px solid ${C.border}`, borderTop: `1px solid ${C.border}` }
                    : { bottom: -6.5, borderRight: `1px solid ${C.border}`, borderBottom: `1px solid ${C.border}` }),
                }}
              />
            )}
            <div className="flex items-start gap-3">
              {hint.art && <MomentArt art={hint.art} width={64} shadow={false} className="-my-1 shrink-0" />}
              <div className="min-w-0">
                <p className="m-0 text-[16px] font-extrabold leading-snug" style={{ color: C.text, fontFamily: "var(--font-display)" }}>
                  {hint.title}
                </p>
                <p className="m-0 mt-1 text-[13px] leading-snug" style={{ color: C.textMid }}>{fill(hint.body)}</p>
              </div>
            </div>
            <div className="mt-3 flex justify-end">
              <Button variant="primary" size="sm" pill onClick={close}>Got it</Button>
            </div>
            <Button
              variant="tertiary"
              size="sm"
              iconOnly
              aria-label="Close tip"
              onClick={close}
              className="!absolute right-2 top-2"
            >
              <X size={16} />
            </Button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
