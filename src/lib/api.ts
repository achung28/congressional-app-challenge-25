// Browser helper for our own API routes: sends the signed-in user's Firebase ID token.
import { signOut } from "firebase/auth";
import { auth } from "@/app/firebaseConfig";
import { signedInCall } from "@/lib/signed-in-call";

export class ApiError extends Error {
  constructor(message: string, public status: number, public code?: string) {
    super(message);
  }
}

export async function apiFetch<T = any>(path: string, body?: unknown): Promise<T> {
  await auth.authStateReady();
  const user = auth.currentUser;
  if (!user) throw new ApiError("Please sign in again.", 401, "unauthenticated");
  let token = "";
  const send = async (forceRefresh: boolean) => {
    token = await user.getIdToken(forceRefresh);
    const res = await fetch(path, {
      method: body === undefined ? "GET" : "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        ...(body === undefined ? {} : { "Content-Type": "application/json" }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    return { res, data, status: res.status, code: data.code };
  };
  // The server refuses this sign-in for good: sign out here too, then the page goes to Sign In.
  const endSignIn = async () => {
    if (auth.currentUser?.uid !== user.uid) return;
    const now = await user.getIdToken().catch(() => token);
    if (now === token) await signOut(auth); // another token: someone has just signed in again, for example with a new password
  };
  // Settings reads the 401 of a deletion itself: after a lost answer it means that the account is gone.
  let { res, data } = path === "/api/account/delete" ? await send(false) : await signedInCall(send, endSignIn);
  if (res.status === 403 && data.code === "email-not-verified") {
    // The user may have just clicked the link in the email: get a fresh token that knows that.
    await user.reload();
    if (user.emailVerified) ({ res, data } = await send(true));
  }
  if (!res.ok) throw new ApiError(data.error || "Something went wrong. Please try again.", res.status, data.code);
  return data as T;
}
