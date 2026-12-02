"use client";

import React from "react";
import { useRazorpay } from "./useRazorpay";
import { Sparkles } from "lucide-react";

interface UpgradeButtonProps {
  userId: string;
  userName: string;
  userEmail?: string;
  billingCycle?: "monthly" | "annual";
  onSuccess?: (expiresAt: string) => void;
  /** Shown to the student when payment can't start or fails; defaults to a browser alert. */
  onError?: (message: string) => void;
  className?: string;
  children?: React.ReactNode;
  /**
   * How it looks. `chip` (default): the compact lime button. `pill`: the brand's pill (as on the marketing site and the
   * sign-in pages), full width on a white card: deep green and a centred white label; on hover it lifts and its
   * top-right corner folds over in lime. `badge`: a round lime badge with the sparkle,
   * where there's no room for words (pass an sr-only label as children). `dock`: an item of the student portal's
   * floating dock, `icon` (the padlock render) and a short label (children): over it on a phone, beside it from 640px,
   * shaped like the dock's other items.
   */
  appearance?: "chip" | "pill" | "badge" | "dock";
  /** `dock` only: the picture beside (or above) the label. */
  icon?: React.ReactNode;
  /** `pill` only: `onDark` for a dark green ground (the daily-limit banner): a lime pill with ink text. */
  tone?: "light" | "onDark";
}

export const UpgradeButton: React.FC<UpgradeButtonProps> = ({
  userId,
  userName,
  userEmail,
  billingCycle = "monthly",
  onSuccess,
  onError,
  className = "",
  children,
  appearance = "chip",
  tone = "light",
  icon: railIcon,
}) => {
  const { startPayment, isProcessing } = useRazorpay();

  const handleUpgrade = () => {
    startPayment({
      userId,
      userName,
      userEmail,
      billingCycle,
      onSuccess,
      onError: (err) => (onError ? onError(String(err)) : alert(err)),
    });
  };

  const icon = isProcessing ? (
    <div className="w-4 h-4 border-2 border-[#1D6315]/30 border-t-[#1D6315] rounded-full animate-spin" />
  ) : (
    <Sparkles size={16} strokeWidth={2.4} aria-hidden />
  );

  if (appearance === "pill") {
    return (
      // eslint-disable-next-line no-restricted-syntax -- the brand pill (as .zv-pill on the auth pages), not the Button ladder
      <button
        type="button"
        onClick={handleUpgrade}
        disabled={isProcessing}
        aria-busy={isProcessing || undefined}
        className={`group/upgrade relative isolate inline-flex h-10 items-center justify-center gap-2 overflow-hidden rounded-full border-none px-5 text-[14px] font-bold ${tone === "onDark" ? "text-[#1D6315] shadow-[0_5px_0_-2px_rgba(0,0,0,0.25)]" : "text-white shadow-[0_5px_0_-2px_rgba(29,99,21,0.28)]"} transition-[transform,box-shadow] duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] hover:-translate-y-0.5 hover:shadow-[0_9px_0_-3px_rgba(29,99,21,0.3)] active:translate-y-px focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[rgba(166,207,8,0.55)] disabled:cursor-not-allowed disabled:opacity-70 disabled:hover:translate-y-0 motion-reduce:transition-none motion-reduce:hover:translate-y-0 ${className}`}
        // The student portal's primary (globals.css, "Student portal buttons"): the same gradient, height and text.
        style={{
          background: tone === "onDark" ? "linear-gradient(180deg, #B4DA1E 0%, #A6CF08 100%)" : "linear-gradient(180deg, #2E8228 0%, #22661F 100%)",
          fontFamily: "var(--font-body)",
        }}
      >
        {/* the fold: the top-right corner turns over to show lime (the card's white behind it) */}
        <span
          aria-hidden
          className="absolute -right-0.5 -top-0.5 -z-10 h-0 w-0 rounded-bl-[8px] transition-[width,height] duration-300 group-hover/upgrade:h-5 group-hover/upgrade:w-5 motion-reduce:transition-none"
          style={{ background: tone === "onDark" ? "linear-gradient(225deg, #1D6315 0 50%, #FFFFFF 50% 100%)" : "linear-gradient(225deg, #FFFFFF 0 50%, #A6CF08 50% 100%)" }}
        />
        <span>{children || "Unlock Pro"}</span>
        {isProcessing && (
          <span aria-hidden className="h-4 w-4 rounded-full border-2 border-current/35 border-t-current animate-spin" />
        )}
      </button>
    );
  }

  if (appearance === "dock") {
    return (
      // eslint-disable-next-line no-restricted-syntax -- a dock item (icon and label), not the Button ladder
      <button
        type="button"
        onClick={handleUpgrade}
        disabled={isProcessing}
        aria-busy={isProcessing || undefined}
        className={`group/upgrade flex h-14 min-w-[64px] flex-col items-center justify-center gap-0.5 whitespace-nowrap rounded-full border-none bg-transparent px-2 text-[11.5px] font-bold leading-none text-[#1D6315] transition-colors hover:bg-[var(--nav-hover)] sm:h-11 sm:flex-row sm:gap-1.5 sm:pl-2 sm:pr-4 sm:text-[14px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[rgba(166,207,8,0.9)] disabled:cursor-wait disabled:opacity-70 ${className}`}
        style={{ fontFamily: "var(--font-body)" }}
      >
        <span
          aria-hidden
          className="grid h-7 w-7 place-items-center transition-transform duration-300 ease-out group-hover/upgrade:-translate-y-0.5 group-hover/upgrade:-rotate-6 motion-reduce:transition-none motion-reduce:group-hover/upgrade:transform-none"
        >
          {isProcessing ? <span className="h-5 w-5 rounded-full border-2 border-[#1D6315]/30 border-t-[#1D6315] animate-spin" /> : railIcon}
        </span>
        {children || "Unlock Pro"}
      </button>
    );
  }

  if (appearance === "badge") {
    return (
      // eslint-disable-next-line no-restricted-syntax -- a round icon badge for the sidebar rail, not the Button ladder
      <button
        type="button"
        onClick={handleUpgrade}
        disabled={isProcessing}
        aria-busy={isProcessing || undefined}
        className={`group/upgrade relative inline-flex items-center justify-center rounded-full border-none p-0 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[rgba(166,207,8,0.55)] disabled:cursor-not-allowed disabled:opacity-60 ${className}`}
      >
        <span
          aria-hidden
          className="grid h-9 w-9 place-items-center rounded-full transition-transform duration-300 group-hover/upgrade:scale-110 group-hover/upgrade:-rotate-6 motion-reduce:transition-none motion-reduce:group-hover/upgrade:transform-none"
          style={{ background: "#A6CF08", color: "#1D6315", boxShadow: "inset 0 -2px 0 rgba(29,99,21,0.18)" }}
        >
          {icon}
        </span>
        {children}
      </button>
    );
  }

  return (
    <button
      onClick={handleUpgrade}
      disabled={isProcessing}
      className={`relative inline-flex items-center gap-2 px-4 py-2 bg-[#A6CF08] text-[#1D6315] rounded-lg font-bold shadow-[0_8px_18px_-10px_rgb(184_214_63/0.9)] hover:bg-[#8DB000] transition-all disabled:opacity-50 disabled:cursor-not-allowed ${className}`}
    >
      {icon}
      {children || "Unlock Pro"}
    </button>
  );
};

export default UpgradeButton;
