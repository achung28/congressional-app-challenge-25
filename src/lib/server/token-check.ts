// Who sent this request? Checks the Firebase ID token and tells a bad token from a problem on our side.
import type { DecodedIdToken } from "firebase-admin/auth";

type Verifier = { verifyIdToken(token: string, checkRevoked?: boolean): Promise<DecodedIdToken> };

// The token is bad or out of date, or the login is deleted, switched off or signed out everywhere.
const REFUSED = ["auth/argument-error", "auth/invalid-id-token", "auth/id-token-expired", "auth/id-token-revoked", "auth/user-disabled", "auth/user-not-found"];

function looksLikeToken(token: string): boolean {
  const parts = token.split(".");
  try {
    return parts.length === 3 && parts.slice(0, 2).every((p) => {
      const x = JSON.parse(Buffer.from(p, "base64url").toString());
      return x !== null && typeof x === "object";
    });
  } catch {
    return false;
  }
}

/** The user behind the token, or null when the token is refused. A broken server key or no answer from Google is thrown. */
export async function checkIdToken(auth: Verifier, token: string): Promise<DecodedIdToken | null> {
  if (!looksLikeToken(token)) return null;
  try {
    return await auth.verifyIdToken(token, true); // true = also refuse deleted, disabled and revoked logins
  } catch (e) {
    const { code, message } = e as { code?: unknown; message?: unknown };
    if (!REFUSED.includes(String(code)) || /public keys|Error while making request/i.test(String(message))) throw e;
    // Only the code goes into the log, never the token.
    const otherProject = /incorrect "(aud|iss)"/.test(String(message));
    console.warn(`[api] sign-in refused: ${code}${otherProject ? " (FIREBASE_SERVICE_ACCOUNT is from another Firebase project than the sign-in)" : ""}`);
    return null;
  }
}
