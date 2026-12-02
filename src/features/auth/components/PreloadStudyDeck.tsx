"use client";

import { useEffect } from "react";
import { preloadStudyDeck } from "@/components/shared/loaders/StudyDeck/studyObjects";

/**
 * The post-sign-in loader appears the moment the auth reply lands; warm its renders while the person is still
 * typing so its first frame is instant. Rendered by the pages that sign someone in (login, register).
 */
export function PreloadStudyDeck() {
  useEffect(() => {
    const timer = setTimeout(preloadStudyDeck, 800);
    return () => clearTimeout(timer);
  }, []);
  return null;
}
