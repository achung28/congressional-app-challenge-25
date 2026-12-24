import { NextResponse } from "next/server";
import { Timestamp } from "firebase-admin/firestore";
import { adminDb } from "@/lib/server/admin";
import { pairDayPath } from "@/lib/server/dates";
import { HttpError, readJson, requireUser, route } from "@/lib/server/http";

// POST { friendId } → ends the friendship for both people: first the meetups, then the connection and both friend records together.
// Safe to repeat: it also finishes a removal that stopped half way, and says ok when nothing is left.
export const POST = route(async (req) => {
  const user = await requireUser(req);
  const { friendId } = await readJson(req);
  if (typeof friendId !== "string" || !friendId || friendId.includes("/") || friendId === user.uid) {
    throw new HttpError(400, "Bad request.");
  }
  const db = adminDb();
  const [mine, theirs, conns] = await Promise.all([
    db.doc(`users/${user.uid}/friends/${friendId}`).get(),
    db.doc(`users/${friendId}/friends/${user.uid}`).get(),
    db.collection("connections").where("users", "array-contains", user.uid).get(),
  ]);

  // The friend records can name a connection that is gone already, while its meetups are still there.
  const ids = new Set<string>(conns.docs.filter((c) => c.get("users").includes(friendId)).map((c) => c.id));
  for (const f of [mine, theirs]) if (f.get("connectionId")) ids.add(String(f.get("connectionId")));
  const deleteMeetups = () => Promise.all([...ids].map((id) => db.recursiveDelete(db.collection(`connections/${id}/meetups`))));

  await deleteMeetups();
  await db.runTransaction(async (t) => {
    const connections = await Promise.all([...ids].map((id) => t.get(db.doc(`connections/${id}`))));
    // The day that was counted last stays for three days, so the same day can't earn points again in a new friendship.
    const lastDay = connections.map((c) => c.get("lastDay")).filter((day) => typeof day === "string").sort().at(-1);
    if (lastDay) {
      t.set(db.doc(pairDayPath(user.uid, friendId)), { users: [user.uid, friendId], lastDay, expireAt: Timestamp.fromMillis(Date.now() + 3 * 86400000) });
    }
    connections.forEach((c) => t.delete(c.ref));
    t.delete(mine.ref);
    t.delete(theirs.ref);
  });
  await deleteMeetups(); // one that was logged in between
  return NextResponse.json({ ok: true });
});
