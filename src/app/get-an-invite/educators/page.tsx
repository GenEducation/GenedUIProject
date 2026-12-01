import type { Metadata } from "next";
import { AuthExperienceShell } from "@/features/auth/components/AuthExperienceShell";
import { EducatorInviteForm } from "@/features/invite/EducatorInviteForm";

export const metadata: Metadata = {
  title: "Educator Invite | Zoovi",
  description:
    "Ask for an educator invite to Zoovi: a 1-on-1 AI tutor for Class 3 to 9 that follows the school textbook, with a teacher view of every student's progress.",
};

/** Where every educator "Get an Invite" / "Register for the Educator Programme" lands (EDUCATOR_INVITE_HREF). */
export default function EducatorInvitePage() {
  return (
    <AuthExperienceShell
      kind="educator"
      formTitle="Request an educator invite"
      formSubtitle="A short two-step form for teachers, school leaders and education partners."
      storyTitle="More support for students. More insight for educators."
      storyBody="One teacher can't be at every desk at once. Zoovi can."
      backHref="/for-educators"
      backLabel="Back to Zoovi for Educators"
      benefits={[
        "Connect with our team",
        "Plan your school's Zoovi setup",
        "Introduce Zoovi to your students",
      ]}
      image={{
        src: "/zoovi/educators/lab/050.webp",
        alt: "Zoovi learning devices arranged across a classroom",
        width: 1600,
        height: 1000,
      }}
    >
      <EducatorInviteForm />
    </AuthExperienceShell>
  );
}
