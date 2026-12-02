"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { resetPassword } from "../authService";
import { Button } from "@/components/ui/Button";
import { asError } from "@/utils/errors";
import { FormAlert, FormSuccess, PasswordField, PRIMARY_LINK, TextField } from "@/features/forms/fields";
import { useFirstErrorFocus } from "@/features/forms/useFirstErrorFocus";

interface ResetPasswordProps {
  token: string;
  initialEmail?: string;
}

type Field = "email" | "otp" | "password" | "confirm";

/** The emailed-link reset form (/reset-password?email=…): email, the code, and the new password twice. */
export function ResetPassword({ initialEmail = "" }: ResetPasswordProps) {
  const [email, setEmail] = useState(initialEmail);
  const [otpCode, setOtpCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const { formRef, focusFirstError } = useFirstErrorFocus();

  const clear = (field: Field) => {
    setErrors((prev) => (prev[field] ? { ...prev, [field]: undefined } : prev));
    setServerError(null);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const next: Partial<Record<Field, string>> = {};
    if (!email.trim()) next.email = "Enter the email address on your account.";
    if (!otpCode.trim()) next.otp = "Enter the code from your email.";
    if (!password) next.password = "Choose a new password.";
    else if (password.length < 8) next.password = "Password must be at least 8 characters";
    if (!confirmPassword) next.confirm = "Type the new password again.";
    else if (password && password !== confirmPassword) next.confirm = "Passwords do not match";
    setErrors(next);
    if (Object.keys(next).length) {
      focusFirstError();
      return;
    }

    setIsSubmitting(true);
    setServerError(null);
    try {
      await resetPassword({ email: email.trim(), otp_code: otpCode.trim(), new_password: password });
      setIsSuccess(true);
    } catch (err) {
      setServerError(asError(err).message || "Failed to reset password");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isSuccess) {
    return (
      <FormSuccess title="Password reset" message="Your password has been reset successfully.">
        <Link href="/login" className={PRIMARY_LINK}>
          Log in
        </Link>
      </FormSuccess>
    );
  }

  return (
    <form ref={formRef} noValidate onSubmit={handleSubmit} className="space-y-5">
      <TextField
        id="reset-email"
        label="Email address"
        type="email"
        autoComplete="email"
        value={email}
        onChange={(e) => (setEmail(e.target.value), clear("email"))}
        error={errors.email}
      />
      <TextField
        id="reset-otp"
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
        id="reset-password"
        label="New password"
        autoComplete="new-password"
        hint="At least 8 characters."
        value={password}
        onChange={(e) => (setPassword(e.target.value), clear("password"))}
        error={errors.password}
      />
      <PasswordField
        id="reset-confirm"
        label="Confirm new password"
        autoComplete="new-password"
        value={confirmPassword}
        onChange={(e) => (setConfirmPassword(e.target.value), clear("confirm"))}
        error={errors.confirm}
      />

      {serverError ? <FormAlert>{serverError}</FormAlert> : null}

      <Button type="submit" size="lg" fullWidth loading={isSubmitting}>
        Reset password
      </Button>
    </form>
  );
}
