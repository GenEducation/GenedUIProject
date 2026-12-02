"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { AuthAside, AuthLayout } from "@/features/auth/components/AuthLayout";
import { ResetPassword } from "@/features/auth/components/ResetPassword";
import { RESET_SCENE } from "@/features/auth/authArt";

function ResetPasswordContent() {
  const searchParams = useSearchParams();
  const token = searchParams?.get("token") || "";
  const email = searchParams?.get("email") || "";

  return <ResetPassword token={token} initialEmail={email} />;
}

export default function ResetPasswordPage() {
  return (
    <AuthLayout
      back="/login"
      art={RESET_SCENE}
      title={
        <>
          Set a new <mark className="zv-mark">password</mark>
        </>
      }
      lead="Enter the code from your email and choose a new password to get back to learning."
      aside={
        <AuthAside prompt="Remembered it?" href="/login">
          Log in
        </AuthAside>
      }
    >
      {/* useSearchParams needs a Suspense boundary; the frame renders straight away around it. */}
      <Suspense fallback={<p className="text-sm text-muted">Loading…</p>}>
        <ResetPasswordContent />
      </Suspense>
    </AuthLayout>
  );
}
