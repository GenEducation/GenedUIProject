import Link from "next/link";
import { AuthAside, AuthLayout } from "./AuthLayout";
import { PRIMARY_LINK, SECONDARY_LINK, TEXT_LINK } from "@/features/forms/styles";
import { PAUSED_SCENE } from "@/features/auth/authArt";

/**
 * Stand-in for /register while new sign-ups are paused (see SIGNUP_ENABLED): the shared auth frame, its render the
 * last jigsaw piece clicking into place ("finishing touches"), and a way to log in or ask for an invite instead.
 */
export function SignupPaused() {
  return (
    <AuthLayout
      aside={
        <AuthAside prompt="Have an account?" href="/login">
          Log in
        </AuthAside>
      }
      art={PAUSED_SCENE}
      title={
        <>
          We&apos;re building something <mark className="zv-mark">better</mark>.
        </>
      }
      lead="New accounts are on hold while we put the finishing touches on Zoovi. Already have an account? You can still log in as usual."
    >
      <div className="flex flex-col items-center text-center">
        <h2 className="text-xl leading-tight text-ink">Already on Zoovi, or want to be?</h2>
        <div className="mt-5 flex w-full flex-col gap-3">
          <Link href="/login" className={PRIMARY_LINK}>
            Log in
          </Link>
          <Link href="/get-an-invite" className={SECONDARY_LINK}>
            Get an invite
          </Link>
        </div>
        <Link href="/pre-order" className={`mt-5 text-sm ${TEXT_LINK}`}>
          Or sign up for the free pilot
        </Link>
      </div>
    </AuthLayout>
  );
}
