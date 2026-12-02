"use client";

import { useState } from "react";
import { Link2, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Select } from "@/components/ui/Select";
import { useStudentStore } from "../../store/useStudentStore";
import type { PartnerAssociationStatus } from "@/features/student/services/studentService";
import { NO_SUBJECTS_ART, SCHOOL_SENT_ART } from "../../theme/momentArt";
import { PROFILE_ANCHOR } from "./profilePriority";
import { CardActions, CardHeading, ProfileCard, StatusPill } from "./ProfileCard";

/** Dropdown hint for a school the student already has a request with. */
const PARTNER_STATUS_HINT: Record<PartnerAssociationStatus, string | undefined> = {
  NOT_REQUESTED: undefined,
  PENDING: "Request pending",
  APPROVED: "Connected",
  REJECTED: "Request declined",
  REVOKED: "Access ended",
};

export function SchoolCard({ index, featured = false }: { index: number; featured?: boolean }) {
  const {
    availablePartners,
    enrolledPartners,
    isEnrolledPartnersLoading,
    sendPartnerRequest,
    partnerRequestStatus,
  } = useStudentStore();
  const [picking, setPicking] = useState(false);
  const [selected, setSelected] = useState("");

  const sending = partnerRequestStatus === "loading";
  const pending = availablePartners.filter((p) => p.association_status === "PENDING");
  const connected = enrolledPartners.length > 0;

  const handleSend = async () => {
    if (!selected) return;
    await sendPartnerRequest(selected);
    setSelected("");
    setPicking(false);
  };

  const status = isEnrolledPartnersLoading ? (
    <Loader2 size={18} className="animate-spin text-[var(--text-muted)]" aria-label="Loading school" />
  ) : connected ? (
    enrolledPartners.map((p, i) => (
      <StatusPill key={p.partner_id ?? p.id ?? `ep-${i}`} tone="on">
        {p.organization ?? "Connected"}
      </StatusPill>
    ))
  ) : pending.length > 0 ? (
    pending.map((p, i) => (
      <StatusPill key={p.partner_id ?? p.id ?? `pp-${i}`} tone="pending">
        Pending · {p.organization}
      </StatusPill>
    ))
  ) : (
    <StatusPill tone="todo">Not connected</StatusPill>
  );

  return (
    <ProfileCard id={PROFILE_ANCHOR.school} index={index} featured={featured}>
      <CardHeading
        // Connected or asked: the mailbox, its lime flag up (request sent). Not yet: a signpost, its lime arm pointing on.
        art={connected || pending.length > 0 ? SCHOOL_SENT_ART : NO_SUBJECTS_ART}
        title={featured ? "Connect your school" : "School"}
        status={status}
        description="Connect your school to get personalized learning plans and relevant updates."
      />

      {!picking && (
        <CardActions>
          <Button
            variant={featured ? "primary" : "secondary"}
            size="md"
            onClick={() => setPicking(true)}
            leadingIcon={<Link2 size={16} />}
          >
            {connected ? "Link another school" : "Link school"}
          </Button>
        </CardActions>
      )}

      {picking && (
        <div className="mt-auto pt-5 sm:pl-[68px]">
        <div className="flex flex-col gap-3 rounded-2xl bg-[var(--canvas)] p-4 @[560px]/card:flex-row @[560px]/card:items-center">
          <div className="min-w-0 flex-1">
            <Select
              aria-label="Choose your school"
              placeholder="Choose your school…"
              value={selected}
              onChange={setSelected}
              disabled={sending}
              options={availablePartners.map((p, i) => ({
                value: String(p.partner_id ?? p.id ?? `avp-${i}`),
                label: p.organization ?? "",
                hint: p.association_status ? PARTNER_STATUS_HINT[p.association_status] : undefined,
                // Any existing association blocks a new request ("Association already exists").
                disabled: !!p.association_status && p.association_status !== "NOT_REQUESTED",
              }))}
            />
          </div>
          <div className="flex gap-2">
            <Button variant="tertiary" onClick={() => { setPicking(false); setSelected(""); }}>
              Cancel
            </Button>
            <Button variant="primary" onClick={handleSend} disabled={!selected || sending}>
              {sending ? <Loader2 size={15} className="animate-spin" /> : "Send request"}
            </Button>
          </div>
        </div>
        </div>
      )}
    </ProfileCard>
  );
}
