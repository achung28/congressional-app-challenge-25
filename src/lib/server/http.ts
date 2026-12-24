// Small helpers shared by the API routes: errors, sign-in check, JSON body, daily limits.
import { NextResponse } from "next/server";
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import type { DocumentReference } from "firebase-admin/firestore";
import type { DecodedIdToken } from "firebase-admin/auth";
import { adminAuth, adminDb } from "./admin";
import { checkIdToken } from "./token-check";
import { hoursToNextUtcDay } from "./dates";

export class HttpError extends Error {
  constructor(public status: number, message: string, public code?: string) {
    super(message);
  }
}

/** Wraps a route so thrown HttpErrors become JSON responses and anything else becomes a plain 500. */
export function route(fn: (req: Request) => Promise<Response>) {
  return async (req: Request) => {
    try {
      return await fn(req);
    } catch (e) {
      if (e instanceof HttpError) {
        return NextResponse.json({ error: e.message, code: e.code }, { status: e.status });
      }
      console.error("[api]", e);
      return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
    }
  };
}

/** The signed-in user, from the "Authorization: Bearer <Firebase ID token>" header. */
export async function requireUser(req: Request): Promise<DecodedIdToken> {
  const match = (req.headers.get("authorization") || "").match(/^Bearer (.+)$/);
  if (!match) throw new HttpError(401, "Please sign in again.", "unauthenticated");
  // A missing or broken FIREBASE_SERVICE_ACCOUNT is thrown here and becomes a logged 500, not "sign in again".
  const user = await checkIdToken(adminAuth(), match[1]);
  if (!user) throw new HttpError(401, "Please sign in again.", "unauthenticated");
  return user;
}

/** Logging meetups (scanning and showing the code), using AI and uploading photos need a confirmed email (set REQUIRE_VERIFIED_EMAIL=false to switch off). */
export function requireVerifiedEmail(user: DecodedIdToken) {
  if (process.env.REQUIRE_VERIFIED_EMAIL === "false" || user.email_verified) return;
  throw new HttpError(
    403,
    "Please confirm your email first: open the link we emailed you (Settings → Send the link again).",
    "email-not-verified",
  );
}

export async function readJson(req: Request): Promise<Record<string, unknown>> {
  try {
    const body = await req.json();
    if (body && typeof body === "object" && !Array.isArray(body)) return body;
  } catch {}
  throw new HttpError(400, "Bad request.");
}

/** Counts one use of `bucket` for this user today and refuses once `limit` is reached. Returns the counter's document. */
export async function useDailyQuota(uid: string, bucket: string, limit: number) {
  const day = new Date().toISOString().slice(0, 10); // the UTC day, so the wait is given in hours
  const ref = adminDb().doc(`usage/${uid}_${bucket}_${day}`);
  await adminDb().runTransaction(async (t) => {
    const snap = await t.get(ref);
    const count = snap.exists ? Number(snap.get("count")) || 0 : 0;
    if (count >= limit) {
      const hours = hoursToNextUtcDay(Date.now());
      throw new HttpError(429, `You've reached today's limit. Please try again in about ${hours} ${hours === 1 ? "hour" : "hours"}.`, "quota");
    }
    t.set(
      ref,
      { uid, bucket, day, count: FieldValue.increment(1), expireAt: Timestamp.fromMillis(Date.now() + 3 * 86400000) },
      { merge: true },
    );
  });
  return ref;
}

/** Gives one try back (used when the AI call failed through no fault of the user). Never goes below zero. */
export async function giveBackDailyQuota(ref: DocumentReference) {
  await adminDb().runTransaction(async (t) => {
    const snap = await t.get(ref);
    const count = snap.exists ? Number(snap.get("count")) || 0 : 0;
    if (count > 0) t.update(ref, { count: count - 1 });
  });
}
