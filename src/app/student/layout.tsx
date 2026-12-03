"use client";

import { PartnerRequestModal } from "@/features/student/components/PartnerRequestModal";
import { TestReadyModal } from "@/features/student/components/TestReadyModal";
import { useStudentStore } from "@/features/student/store/useStudentStore";
import { OnboardingFlow } from "@/features/onboarding/components/OnboardingFlow";
import { PageHint } from "@/features/onboarding/hints/PageHint";
import { ProCelebration } from "@/features/billing/components/ProCelebration";
import { useEffect, useState } from "react";
import { useNotificationStore } from "@/store/useNotificationStore";
import { ToastStack, ToastItem } from "@/features/teacher/components/Toast";

export default function StudentLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { studentProfile } = useStudentStore();
  const { fetchNotifications, initStream } = useNotificationStore();
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const pushToast = (toast: Omit<ToastItem, "id">) => {
    setToasts((prev) => [...prev, { ...toast, id: Date.now() + Math.random() }]);
  };

  const dismissToast = (id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  // Fetch notification history so the bell's unread badge is correct before the bell mounts
  useEffect(() => {
    if (!studentProfile?.user_id) return;
    fetchNotifications(studentProfile.user_id);

    const onFocus = () => fetchNotifications(studentProfile.user_id);
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [studentProfile, fetchNotifications]);

  // Subscribe to real-time notification stream (SSE) via the shared notification store
  useEffect(() => {
    if (!studentProfile?.user_id) return;

    const unsubscribe = initStream(studentProfile.user_id, (data) => {
      // Show success style for live sessions, otherwise success/error
      const toastType = data.type === "ERROR" || data.type === "WARNING" ? "error" : "success";
      pushToast({
        type: toastType,
        title: data.title || "Reminder",
        description: data.message,
      });
    });

    return () => {
      unsubscribe();
    };
  }, [studentProfile, initStream]);

  return (
    <>
      {/* Marks the student portal for its button system (globals.css, "Student portal buttons"). */}
      <span data-portal="student" hidden />
      {children}

      {/* Global Student Modals */}
      <PartnerRequestModal />

      {/* Asks what to do with a test that finished generating — mounted here
          because generation often outlives the page that started it. */}
      <TestReadyModal />

      {/* Onboarding for a new student (name → tutor → placement → arrival), on whichever page they land: one
          full-screen trail, one step at a time. Afterwards, each page explains itself once with a small hint. */}
      <OnboardingFlow />
      <PageHint />

      {/* "You're Pro!": the padlock unlocks once a payment is verified, wherever the upgrade started. */}
      <ProCelebration />

      {/* Global Real-time Toasts stack */}
      <ToastStack toasts={toasts} onDismiss={dismissToast} />
    </>
  );
}
