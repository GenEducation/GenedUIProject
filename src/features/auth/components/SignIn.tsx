"use client";

import type { ChangeEvent, FormEvent } from "react";
import Link from "next/link";

import { GoogleAuthButton } from "./GoogleAuthButton";
import { Button } from "@/components/ui/Button";
import { FormAlert, PasswordField, TEXT_LINK, TextField } from "@/features/forms/fields";
import { useFirstErrorFocus } from "@/features/forms/useFirstErrorFocus";

interface SignInProps {
  loginData: {
    username: string;
    password: string;
  };
  onChange: (event: ChangeEvent<HTMLInputElement>) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  /** Omit to hide the "Sign up" prompt (e.g. while sign-up is paused). */
  onSwitchToSignup?: () => void;
  isSigningIn: boolean;
  errors: Record<string, string>;
  onGoogleSuccess: (token: string) => void;
}

/**
 * The sign-in form: username, password, then Google. The page (src/app/login/page.tsx) owns the state and the
 * request; this owns the markup, and moves focus to the first field with an error after a failed submit.
 */
export function SignIn({
  loginData,
  onChange,
  onSubmit,
  onSwitchToSignup,
  isSigningIn,
  errors,
  onGoogleSuccess,
}: SignInProps) {
  const { formRef, focusFirstError } = useFirstErrorFocus();

  return (
    <div className="space-y-6">
      <form
        ref={formRef}
        noValidate
        onSubmit={(event) => {
          onSubmit(event);
          focusFirstError();
        }}
        className="space-y-5"
      >
        <TextField
          id="login-username"
          name="username"
          label="Username"
          value={loginData.username}
          onChange={onChange}
          error={errors.username}
          autoComplete="username"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
        />

        <div>
          <PasswordField
            id="login-password"
            name="password"
            label="Password"
            value={loginData.password}
            onChange={onChange}
            error={errors.password}
            autoComplete="current-password"
          />
          <div className="mt-2 flex justify-end">
            <Link href="/forgot-password" className={`text-sm ${TEXT_LINK}`}>
              Forgot password?
            </Link>
          </div>
        </div>

        {errors.root ? <FormAlert>{errors.root}</FormAlert> : null}

        <Button type="submit" size="lg" fullWidth loading={isSigningIn}>
          Log in
        </Button>
      </form>

      <div className="flex items-center gap-3" aria-hidden="true">
        <span className="h-px flex-1 bg-border" />
        <span className="text-xs font-bold uppercase tracking-[0.14em] text-muted">or</span>
        <span className="h-px flex-1 bg-border" />
      </div>

      <GoogleAuthButton onSuccess={onGoogleSuccess} />

      {onSwitchToSignup ? (
        <p className="text-center text-sm text-ink-mid">
          Don&apos;t have an account?{" "}
          <Button variant="tertiary" size="sm" onClick={onSwitchToSignup} className="underline">
            Sign up
          </Button>
        </p>
      ) : null}
    </div>
  );
}
