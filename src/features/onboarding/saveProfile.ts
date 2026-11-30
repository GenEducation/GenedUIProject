import { updateProfile } from "@/features/auth/authService";
import { useStudentStore, type StudentProfile } from "@/features/student/store/useStudentStore";

/** Save profile fields and carry the server's answer into the store and the cached profile (as Profile does). */
export async function saveProfile(updates: Omit<Parameters<typeof updateProfile>[0], "user_id">): Promise<StudentProfile> {
  const current = useStudentStore.getState().studentProfile;
  if (!current) throw new Error("You're signed out. Sign in again to continue.");
  const res = await updateProfile({ user_id: current.user_id, ...updates });
  const next: StudentProfile = {
    ...current,
    name: res.name ?? current.name,
    age: res.age ?? current.age,
    school_board: res.school_board ?? current.school_board,
    ai_name: res.ai_name ?? current.ai_name,
    tutor_voice: res.tutor_voice ?? updates.tutor_voice ?? current.tutor_voice,
  };
  useStudentStore.getState().setStudentProfile(next);
  try {
    const stored = JSON.parse(localStorage.getItem("gened_user_profile") || "{}");
    localStorage.setItem("gened_user_profile", JSON.stringify({ ...stored, ...next }));
    if (res.access_token) localStorage.setItem("gened_auth_token", res.access_token);
  } catch {
    // A corrupt cache is healed by the next profile fetch.
  }
  return next;
}
