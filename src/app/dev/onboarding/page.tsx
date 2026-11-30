"use client";

/**
 * Dev-only harness for the new-student onboarding trail: seeds the stores with a fake student and placement state so
 * each stop can be looked at without a fresh account. `?step=welcome|name|tutor|intro|item|complete|error|arrival`.
 * Saving goes to the real API (and fails without one); use the switcher to move between stops. Not linked from the app.
 */
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { OnboardingFlow } from "@/features/onboarding/components/OnboardingFlow";
import { useOnboardingStore } from "@/features/onboarding/store/useOnboardingStore";
import { usePlacementStore, type PlacementPhase } from "@/features/placement/store/usePlacementStore";
import { useStudentStore } from "@/features/student/store/useStudentStore";
import { PLACEMENT_ITEMS } from "@/test/msw/handlers/placement";

const STEPS = ["welcome", "name", "tutor", "intro", "item", "complete", "error", "arrival"] as const;
type Step = (typeof STEPS)[number];

function seed(step: Step) {
  const named = step !== "welcome" && step !== "name";
  useStudentStore.getState().setStudentProfile({
    user_id: "dev-student",
    username: "dev",
    email: "",
    role: "STUDENT",
    name: named ? "Togi" : "",
    ai_name: "Zoovi",
    grade: 7,
    school_board: "CBSE",
  });
  useOnboardingStore.setState({
    welcomed: step === "name",
    users: { "dev-student": { inProgress: true, voiceConfirmed: step !== "tutor" } },
  });
  const phase: PlacementPhase =
    step === "welcome" || step === "name" ? "idle"
      : step === "tutor" || step === "intro" ? "intro"
        : step === "arrival" ? "unavailable"
          : step;
  usePlacementStore.setState({
    phase,
    checkStatus: async () => {},
    subjects: ["English", "Mathematics", "Science"],
    totalItems: 24,
    totalBlocks: 3,
    currentIndex: 0,
    grade: 7,
    board: "CBSE",
    startedAt: Date.now() - 9 * 60_000,
    completedAt: Date.now(),
    errorMessage: step === "error" ? "The test service didn't answer. Check your connection." : null,
    currentBlock: step === "item"
      ? { block_index: 0, item_count: PLACEMENT_ITEMS.length, start_index: 0, answered: 0, slots: [], items: PLACEMENT_ITEMS }
      : null,
    draftResponses: {},
  });
}

function Harness() {
  const params = useSearchParams();
  const initial = (STEPS as readonly string[]).includes(params.get("step") ?? "") ? (params.get("step") as Step) : "welcome";
  const [step, setStep] = useState<Step>(initial);
  const [ready, setReady] = useState(false);
  useEffect(() => { seed(step); setReady(true); }, [step]);
  return (
    <div className="min-h-screen" style={{ background: "#F7F4EA" }}>
      <p className="p-6 text-sm text-[var(--text-mid)]">Dashboard placeholder (the trail covers it).</p>
      {ready && <OnboardingFlow />}
      <div className="fixed bottom-3 left-1/2 z-[200] flex -translate-x-1/2 flex-wrap gap-1 rounded-full bg-black/75 p-1.5 text-[12px]">
        {STEPS.map((s) => (
          // eslint-disable-next-line no-restricted-syntax -- dev-only switcher
          <button key={s} type="button" onClick={() => setStep(s)} className={`rounded-full px-2.5 py-1 ${s === step ? "bg-white text-black" : "text-white"}`}>
            {s}
          </button>
        ))}
      </div>
    </div>
  );
}

export default function OnboardingDevPage() {
  return (
    <Suspense fallback={null}>
      <Harness />
    </Suspense>
  );
}
