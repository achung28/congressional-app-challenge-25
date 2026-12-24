import { NextResponse } from "next/server";
import { adminAuth, adminDb } from "@/lib/server/admin";
import { HttpError, requireUser, route } from "@/lib/server/http";

// POST → deletes the account and everything tied to it, including meetup locations and selfies links.
// Needs a sign-in in the last 5 minutes, like Firebase's own rule for deleting a login.
export const POST = route(async (req) => {
  const user = await requireUser(req);
  if (Date.now() - user.auth_time * 1000 > 5 * 60 * 1000) {
    throw new HttpError(401, "For security, please sign in again to delete your account.", "requires-recent-login");
  }
  const db = adminDb();
  const uid = user.uid;
  const me = db.doc(`users/${uid}`);

  const [friends, incoming, outgoing, conns] = await Promise.all([
    me.collection("friends").get(),
    me.collection("inFriendRequests").listDocuments(),
    me.collection("outFriendRequests").listDocuments(),
    db.collection("connections").where("users", "array-contains", uid).get(),
  ]);

  const connectionIds = new Set<string>(conns.docs.map((d) => d.id));
  friends.docs.forEach((f) => f.get("connectionId") && connectionIds.add(String(f.get("connectionId"))));

  // Connections with their meetups (GPS points, selfies, captions).
  for (const id of connectionIds) await db.recursiveDelete(db.doc(`connections/${id}`));

  const batch = db.batch();
  friends.docs.forEach((f) => batch.delete(db.doc(`users/${f.id}/friends/${uid}`)));
  incoming.forEach((r) => batch.delete(db.doc(`users/${r.id}/outFriendRequests/${uid}`)));
  outgoing.forEach((r) => batch.delete(db.doc(`users/${r.id}/inFriendRequests/${uid}`)));
  await batch.commit();
  // One that a friend logged in between.
  for (const id of connectionIds) await db.recursiveDelete(db.collection(`connections/${id}/meetups`));

  // Your handle, daily counters, the last counted days with removed friends, and the used QR codes: your own and the ones you scanned.
  const records = await Promise.all([
    db.collection("handles").where("uid", "==", uid).get(),
    db.collection("usage").where("uid", "==", uid).get(),
    db.collection("pairDays").where("users", "array-contains", uid).get(),
    db.collection("qrRedemptions").where("owner", "==", uid).get(),
    db.collection("qrRedemptions").where("uid", "==", uid).get(),
  ]);
  await Promise.all(records.flatMap((r) => r.docs.map((d) => d.ref.delete())));

  await db.recursiveDelete(me);
  await adminAuth().deleteUser(uid).catch((err) => {
    if (err?.code !== "auth/user-not-found") throw err; // already gone: the same call was sent twice
  });
  return NextResponse.json({ ok: true });
});
