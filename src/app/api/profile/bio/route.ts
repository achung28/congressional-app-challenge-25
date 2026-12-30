import { NextResponse } from "next/server";
import { adminDb } from "@/lib/server/admin";
import { HttpError, readJson, requireUser, route } from "@/lib/server/http";
import { cleanBio } from "@/lib/utils";

// POST { bio } → saves the short text about yourself. An empty text removes it.
export const POST = route(async (req) => {
  const user = await requireUser(req);
  const body = await readJson(req);
  if (typeof body.bio !== "string" || body.bio.length > 2000) throw new HttpError(400, "Bad request.");
  const bio = cleanBio(body.bio);
  const ref = adminDb().doc(`users/${user.uid}`);
  if (!(await ref.get()).exists) throw new HttpError(404, "Profile not found.");
  await ref.update({ bio });
  return NextResponse.json({ bio });
});
