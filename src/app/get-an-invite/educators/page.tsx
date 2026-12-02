import type { Metadata } from "next";
import { AuthAside, AuthLayout } from "@/features/auth/components/AuthLayout";
import { EducatorInviteForm } from "@/features/invite/EducatorInviteForm";
import { EDUCATOR_SCENE } from "@/features/auth/authArt";

export const metadata: Metadata = {
  title: "Educator Invite | Zoovi",
  description:
    "Ask for an educator invite to Zoovi: a 1-on-1 AI tutor for Class 3 to 9 that follows the school textbook, with a teacher view of every student's progress.",
};

/** Where every educator "Get an Invite" / "Register for the Educator Programme" lands (EDUCATOR_INVITE_HREF). */
export default function EducatorInvitePage() {
  return (
    <AuthLayout
      width="md"
      back="/for-educators"
      title={
        <>
          Bring Zoovi to your <mark className="zv-mark">classroom</mark>
        </>
      }
      lead="A 1-on-1 tutor for every student, Class 3 to 9, that follows your school's textbook. Tell us about your school and we'll WhatsApp you an invite."
      art={EDUCATOR_SCENE}
      aside={
        <AuthAside prompt="Have an account?" href="/login">
          Log in
        </AuthAside>
      }
    >
      <EducatorInviteForm />
    </AuthLayout>
  );
}
