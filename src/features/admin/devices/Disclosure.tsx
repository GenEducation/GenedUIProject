import React from "react";
import { ChevronRight } from "lucide-react";

interface DisclosureProps {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  badge?: React.ReactNode;
  defaultOpen?: boolean;
  className?: string;
  children: React.ReactNode;
}

/**
 * A thin accessible wrapper around semantic <details>/<summary>.
 */
export function Disclosure({
  title,
  subtitle,
  badge,
  defaultOpen = false,
  className = "",
  children,
}: DisclosureProps) {
  return (
    <section>
      <details
        open={defaultOpen}
        className={`group rounded-2xl border border-border bg-white shadow-[0_1px_2px_rgba(29,99,21,.06),0_1px_3px_rgba(29,99,21,.05)] p-5 sm:p-6 ${className}`}
      >
        <summary className="flex cursor-pointer list-none items-start justify-between gap-3 focus:outline-none select-none">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-serif text-lg font-bold text-ink">{title}</h2>
              {badge}
            </div>
            {subtitle ? <p className="text-[13px] text-muted">{subtitle}</p> : null}
          </div>
          <ChevronRight
            size={16}
            className="shrink-0 text-muted transition-transform duration-200 group-open:rotate-90"
          />
        </summary>
        <div className="mt-4 border-t border-border pt-4">{children}</div>
      </details>
    </section>
  );
}
