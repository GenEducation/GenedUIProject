"use client";

import { useState, ChangeEvent, FormEvent } from "react";
import { useRouter } from "next/navigation";
import { SIGNUP_ENABLED } from "@/constants/features";
import { AuthAside, AuthLayout } from "@/features/auth/components/AuthLayout";
import { PreloadStudyDeck } from "@/features/auth/components/PreloadStudyDeck";
import { LOGIN_SCENE } from "@/features/auth/authArt";
import { SignIn } from "@/features/auth/components/SignIn";
import { signIn } from "@/features/auth/authService";
import { useStudentStore } from "@/features/student/store/useStudentStore";
import { useParentStore } from "@/features/parent/store/useParentStore";
import { useTeacherStore } from "@/features/teacher/store/useTeacherStore";
import { GoogleOAuthProvider } from "@react-oauth/google";
import { useLoaderStore } from "@/stores/useLoaderStore";
import { completeAndRedirect, getRedirectParam, withRedirect } from "@/features/auth/usePostAuthRedirect";

export default function LoginPage() {
  const router = useRouter();
  const [loginData, setLoginData] = useState({ username: "", password: "" });
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const validateSignIn = () => {
    const errs: Record<string, string> = {};
    // Only "required" here: password rules belong to sign-up and reset, not to logging in with an existing one.
    if (!loginData.username.trim()) errs.username = "Enter your username.";
    if (!loginData.password) errs.password = "Enter your password.";
    return errs;
  };

  const persistAndRedirect = (token: Awaited<ReturnType<typeof signIn>>) => {
    localStorage.setItem("gened_auth_token", token.access_token);
    localStorage.setItem("gened_user_profile", JSON.stringify(token));

    const normalizedRole = token.role?.toLowerCase() ?? "student";
    const role =
      normalizedRole === "student" ||
      normalizedRole === "partner" ||
      normalizedRole === "parent" ||
      normalizedRole === "teacher" ||
      normalizedRole === "admin"
        ? (normalizedRole as "student" | "partner" | "parent" | "teacher" | "admin")
        : ("student" as const);

    localStorage.setItem("gened_user_role", role);
    if (role === "partner") localStorage.setItem("gened_partner_id", token.user_id);

    if (role === "teacher") {
      useTeacherStore.getState().setTeacherProfile({
        user_id: token.user_id || "",
        username: token.username || "",
        email: token.email || "",
        role: token.role || "TEACHER",
        full_name: token.full_name || token.username || "",
        title: token.title || "",
        subjects: token.subjects || [],
        partner_id: token.partner_id,
      });
    } else if (role === "student") {
      useStudentStore.getState().setStudentProfile({
        user_id: token.user_id,
        username: token.username,
        email: token.email,
        role: token.role,
        name: token.name,
        grade: token.grade,
        school_board: token.school_board,
        ai_name: token.ai_name,
        preferred_voice: token.preferred_voice,
        plan: token.plan,
        plan_expires_at: token.plan_expires_at,
      });
    } else if (role === "parent") {
      useParentStore.getState().setParentProfile({
        user_id: token.user_id || "",
        username: token.username || "",
        email: token.email || "",
        role: token.role || "parent",
        name: token.name || token.full_name || undefined,
      });
    }

    // Every role gets the study deck. It starts once the reply is in (the
    // button's spinner covered the request).
    useLoaderStore.getState().startLoading();
    // Only a safe in-app path in this role's own area (a parent's invitation link, say).
    const redirectPath = getRedirectParam(role);
    completeAndRedirect(router, redirectPath || `/${role}`);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrors({});
    const validationErrors = validateSignIn();
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }
    setIsSigningIn(true);
    try {
      const token = await signIn(loginData);
      persistAndRedirect(token);
    } catch (error) {
      useLoaderStore.getState().stopLoading();
      const rawMsg = error instanceof Error ? error.message : "Unable to complete signin.";
      setErrors({ root: rawMsg });
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    const { name, value } = event.target;
    setLoginData((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => {
      if (!prev[name] && !prev.root) return prev;
      const next = { ...prev };
      delete next[name];
      delete next.root;
      return next;
    });
  };

  const handleGoogleSuccess = async (token: string) => {
    setErrors({});
    setIsSigningIn(true);
    try {
      const { googleSignIn } = await import("@/features/auth/authService");
      const res = await googleSignIn(token);
      persistAndRedirect(res);
    } catch {
      useLoaderStore.getState().stopLoading();
      setErrors({ root: "Google Sign-In failed. Please try again or use your username/password." });
    } finally {
      setIsSigningIn(false);
    }
  };

  return (
    <GoogleOAuthProvider clientId={process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || ""}>
      <PreloadStudyDeck />
      <AuthLayout
        title={<>Welcome <mark className="zv-mark">back</mark>.</>}
        lead="Pick up your lessons, chapters and progress right where you left off."
        art={LOGIN_SCENE}
        aside={
          <AuthAside prompt="New to Zoovi?" href="/get-an-invite" solid>
            Get an invite
          </AuthAside>
        }
      >
        <SignIn
          loginData={loginData}
          onChange={handleChange}
          onSubmit={handleSubmit}
          onSwitchToSignup={SIGNUP_ENABLED ? () => router.push(withRedirect("/register")) : undefined}
          isSigningIn={isSigningIn}
          errors={errors}
          onGoogleSuccess={handleGoogleSuccess}
        />
      </AuthLayout>
    </GoogleOAuthProvider>
  );
}
