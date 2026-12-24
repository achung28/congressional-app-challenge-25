// What to do when the server refuses the sign-in. No imports, so a test can load this file.

type Answer = { status: number; code?: unknown };

// Firebase won't give a new token: the login is deleted, switched off or signed out everywhere (a new password does that).
const GONE = ["auth/user-token-expired", "auth/invalid-refresh-token", "auth/user-not-found", "auth/user-disabled", "auth/user-mismatch"];

const refused = (answer: Answer) => answer.status === 401 && answer.code === "unauthenticated";

/**
 * Sends a call with the sign-in we have. When the server refuses that, once more with a fresh one (`send(true)`), and when that
 * is refused too, `endSignIn` runs, so the page can go to Sign In. A lost connection never ends the sign-in.
 */
export async function signedInCall<T extends Answer>(send: (fresh: boolean) => Promise<T>, endSignIn: () => Promise<void>): Promise<T> {
  const first = await send(false);
  if (!refused(first)) return first;
  let second = first;
  try {
    second = await send(true);
  } catch (err) {
    if (!GONE.includes(String((err as { code?: unknown } | null)?.code))) throw err;
  }
  if (refused(second)) await endSignIn();
  return second;
}
