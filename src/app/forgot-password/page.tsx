"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { AuthAside, AuthLayout } from "@/features/auth/components/AuthLayout";
import { requestPasswordReset, resetPassword } from "@/features/auth/authService";
import { Button } from "@/components/ui/Button";
import { asError } from "@/utils/errors";
import { passwordRuleError } from "@/features/auth/passwordRule";
import { FormAlert, FormSuccess, PasswordField, PRIMARY_LINK, TEXT_LINK, TextField } from "@/features/forms/fields";
import { useFirstErrorFocus } from "@/features/forms/useFirstErrorFocus";
import { FORGOT_SCENE } from "@/features/auth/authArt";

type Field = "email" | "otp" | "password" | "confirm";

/**
 * Forgot password: email → a code by email → the code and a new password. The reset itself is the same call as the
 * emailed-link page (/reset-password).
 */
export default function ForgotPasswordPage() {
  const [step, setStep] = useState<1 | 2>(1);
  const [email, setEmail] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const { formRef, focusFirstError } = useFirstErrorFocus();

  const fail = (next: Partial<Record<Field, string>>) => {
    setErrors(next);
    focusFirstError();
  };

  const handleRequestOtp = async (e: FormEvent) => {
    e.preventDefault();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return fail({ email: "Enter the email address on your account." });
    setErrors({});
    setServerError(null);
    setIsSubmitting(true);
    try {
      await requestPasswordReset(email.trim());
      setStep(2);
    } catch (err) {
      setServerError(asError(err).message || "Failed to send the code.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResetPassword = async (e: FormEvent) => {
    e.preventDefault();
    const next: Partial<Record<Field, string>> = {};
    if (!otpCode.trim()) next.otp = "Enter the code from your email.";
    if (!newPassword) next.password = "Choose a new password.";
    else if (passwordRuleError(newPassword)) next.password = passwordRuleError(newPassword)!;
    if (!confirmPassword) next.confirm = "Type the new password again.";
    else if (newPassword && newPassword !== confirmPassword) next.confirm = "Passwords do not match";
    if (Object.keys(next).length) return fail(next);
    setErrors({});
    setServerError(null);
    setIsSubmitting(true);
    try {
      await resetPassword({ email: email.trim(), otp_code: otpCode.trim(), new_password: newPassword });
      setIsSuccess(true);
    } catch (err) {
      setServerError(asError(err).message || "Failed to reset password");
    } finally {
      setIsSubmitting(false);
    }
  };

  const clear = (field: Field) => {
    setErrors((prev) => (prev[field] ? { ...prev, [field]: undefined } : prev));
    setServerError(null);
  };

  return (
    <AuthLayout
      back="/login"
      art={FORGOT_SCENE}
      title={
        <>
          Reset your <mark className="zv-mark">password</mark>
        </>
      }
      lead={
        step === 1
          ? "Enter the email on your account and we'll send you a 6-digit code."
          : <>We sent a code to <strong className="font-bold text-ink">{email.trim()}</strong>. It may take a minute to arrive.</>
      }
      aside={
        <AuthAside prompt="Remembered it?" href="/login">
          Log in
        </AuthAside>
      }
    >
      {isSuccess ? (
        <FormSuccess title="Password reset" message="You can now log in with your new password.">
          <Link href="/login" className={PRIMARY_LINK}>
            Log in
          </Link>
        </FormSuccess>
      ) : (
        <form
          ref={formRef}
          noValidate
          onSubmit={step === 1 ? handleRequestOtp : handleResetPassword}
          className="space-y-5"
        >
          <p className="text-sm font-bold text-muted">Step {step} of 2</p>

          {step === 1 ? (
            <TextField
              id="forgot-email"
              label="Email address"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => (setEmail(e.target.value), clear("email"))}
              error={errors.email}
            />
          ) : (
            <>
              <TextField
                id="forgot-otp"
                label="6-digit code"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                value={otpCode}
                onChange={(e) => (setOtpCode(e.target.value), clear("otp"))}
                error={errors.otp}
                className="font-mono tracking-[0.4em]"
              />
              <PasswordField
                id="forgot-password"
                label="New password"
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => (setNewPassword(e.target.value), clear("password"))}
                error={errors.password}
              />
              <PasswordField
                id="forgot-confirm"
                label="Confirm new password"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => (setConfirmPassword(e.target.value), clear("confirm"))}
                error={errors.confirm}
              />
            </>
          )}

          {serverError ? <FormAlert>{serverError}</FormAlert> : null}

          <Button type="submit" size="lg" fullWidth loading={isSubmitting}>
            {step === 1 ? "Send code" : "Reset password"}
          </Button>

          <div className="flex flex-col items-center gap-3 text-sm">
            {step === 2 ? (
              <Button
                variant="tertiary"
                onClick={() => {
                  setStep(1);
                  setErrors({});
                  setServerError(null);
                }}
                leadingIcon={<ArrowLeft size={15} aria-hidden />}
              >
                Use a different email
              </Button>
            ) : null}
            <Link href="/login" className={TEXT_LINK}>
              Back to log in
            </Link>
          </div>
        </form>
      )}
    </AuthLayout>
  );
}
