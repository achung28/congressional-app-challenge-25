import { sendEmailVerification, updateProfile, User } from "firebase/auth";
import { doc, getDocFromServer } from "firebase/firestore";
import { db } from "@/app/firebaseConfig";
import { apiFetch, ApiError } from "@/lib/api";
import { saveNewProfile, stillMissing } from "@/lib/save-profile";
import { withTimeout } from "@/lib/loading";

/** The second half of signing up: the server makes the profile (so display names stay unique),
 *  then the login gets the name and the confirmation email goes out. */
export async function createProfile(user: User, displayName: string) {
  const result = await saveNewProfile(() => withTimeout(apiFetch("/api/profile", { displayName, create: true })));
  if (result.ok) {
    // The profile is saved. The name in the login was set by the server too, this only updates the copy in this page.
    await updateProfile(user, { displayName }).catch(() => {});
    // Ask the new user to confirm their email (needed before logging meetups). Sign-up still works if this fails.
    if (!user.emailVerified) await sendEmailVerification(user).catch((err) => console.error("Verification email failed:", err));
  }
  return result;
}

export function profileErrorText(error: unknown) {
  return error instanceof ApiError ? error.message : "Couldn't reach the server. Check your connection and try again.";
}

let hasProfile = ""; // the person whose profile was found, so it is looked up once per visit

/** True only when the server says for certain that there is no profile, also a moment later. A failed read counts as "there is one". */
export const profileMissing = (uid: string) => stillMissing(() => noProfileYet(uid));

/** True only when the profile was really found. */
export async function profileFound(uid: string): Promise<boolean> {
  await noProfileYet(uid);
  return hasProfile === uid;
}

async function noProfileYet(uid: string): Promise<boolean> {
  if (hasProfile === uid) return false;
  try {
    const snap = await getDocFromServer(doc(db, "users", uid));
    if (snap.exists()) hasProfile = uid;
    return !snap.exists();
  } catch {
    return false;
  }
}
