import { NextResponse } from "next/server";
import { adminAuth, adminDb } from "@/lib/server/admin";
import { HttpError, readJson, requireUser, route, useDailyQuota } from "@/lib/server/http";
import { safeAvatar } from "@/lib/server/images";

// POST { email } → the account with exactly that sign-in email (name + avatar only).
// The email is looked up in Firebase Auth, so copying someone's email into a profile doesn't match.
export const POST = route(async (req) => {
  const user = await requireUser(req);
  const { email } = await readJson(req);
  if (typeof email !== "string" || email.length > 254 || !/^[^\s@]+@[^\s@]+$/.test(email.trim())) {
    throw new HttpError(400, "Enter a full email address.");
  }
  await useDailyQuota(user.uid, "search", 100);
  let uid: string;
  try {
    uid = (await adminAuth().getUserByEmail(email.trim().toLowerCase())).uid;
  } catch {
    return NextResponse.json({ results: [] });
  }
  if (uid === user.uid) return NextResponse.json({ results: [] });
  const doc = await adminDb().doc(`users/${uid}`).get();
  if (!doc.exists) return NextResponse.json({ results: [] });
  return NextResponse.json({
    results: [{ id: uid, displayName: doc.get("displayName") || "Unnamed", avatar: safeAvatar(doc.get("avatar")) }],
  });
});
