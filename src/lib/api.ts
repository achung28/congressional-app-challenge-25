// Browser helper for our own API routes: sends the signed-in user's Firebase ID token.
import { auth } from "@/app/firebaseConfig";

export class ApiError extends Error {
  constructor(message: string, public status: number, public code?: string) {
    super(message);
  }
}

export async function apiFetch<T = any>(path: string, body?: unknown): Promise<T> {
  await auth.authStateReady();
  const user = auth.currentUser;
  if (!user) throw new ApiError("Please sign in again.", 401, "unauthenticated");
  const send = async (forceRefresh: boolean) => {
    const token = await user.getIdToken(forceRefresh);
    const res = await fetch(path, {
      method: body === undefined ? "GET" : "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        ...(body === undefined ? {} : { "Content-Type": "application/json" }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return { res, data: await res.json().catch(() => ({})) };
  };
  let { res, data } = await send(false);
  if (res.status === 403 && data.code === "email-not-verified") {
    // The user may have just clicked the link in the email: get a fresh token that knows that.
    await user.reload();
    if (user.emailVerified) ({ res, data } = await send(true));
  }
  if (!res.ok) throw new ApiError(data.error || "Something went wrong. Please try again.", res.status, data.code);
  return data as T;
}
