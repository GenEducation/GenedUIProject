import type { Metadata } from "next";
import { AuthAside, AuthLayout } from "@/features/auth/components/AuthLayout";
import { InviteForm } from "@/features/invite/InviteForm";
import { INVITE_SCENE } from "@/features/auth/authArt";

export const metadata: Metadata = {
  title: "Get an Invite | Zoovi",
  description:
    "Ask for an invite to Zoovi: a 1-on-1 AI tutor for Class 6 to 9 that follows your child's textbook, with a parent home that shows you every step.",
};

/** Where every "Get an Invite" button on the marketing site lands (INVITE_HREF). */
export default function GetAnInvitePage() {
  return (
    <AuthLayout
      width="md"
      back="/for-parents"
      title={
        <>
          Get your <mark className="zv-mark">invite</mark>
        </>
      }
      lead="Daily updates and chapter-by-chapter progress for your child. Tell us about them and we'll WhatsApp you an invite when your place is ready."
      art={INVITE_SCENE}
      aside={
        <AuthAside prompt="Have an account?" href="/login">
          Log in
        </AuthAside>
      }
    >
      <InviteForm />
    </AuthLayout>
  );
}
