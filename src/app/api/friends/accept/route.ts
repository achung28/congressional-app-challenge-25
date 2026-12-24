import { NextResponse } from "next/server";
import { adminDb } from "@/lib/server/admin";
import { HttpError, readJson, requireUser, route } from "@/lib/server/http";

// POST { fromUserId } → accepts a real pending friend request and creates the friendship.
// Already friends (a second tap, or you both asked) is fine too: the answer is the friendship you have.
export const POST = route(async (req) => {
  const user = await requireUser(req);
  const { fromUserId } = await readJson(req);
  if (typeof fromUserId !== "string" || !fromUserId || fromUserId.includes("/") || fromUserId === user.uid) {
    throw new HttpError(400, "Bad request.");
  }
  const db = adminDb();
  const inReq = db.doc(`users/${user.uid}/inFriendRequests/${fromUserId}`);
  const myFriend = db.doc(`users/${user.uid}/friends/${fromUserId}`);
  const theirFriend = db.doc(`users/${fromUserId}/friends/${user.uid}`);
  const connectionRef = db.collection("connections").doc();

  const connectionId = await db.runTransaction(async (t) => {
    const [request, sender, mine, theirs, conns] = await Promise.all([
      t.get(inReq),
      t.get(db.doc(`users/${fromUserId}`)),
      t.get(myFriend),
      t.get(theirFriend),
      t.get(db.collection("connections").where("users", "array-contains", user.uid)),
    ]);
    const shared = conns.docs.filter((c) => c.get("users").includes(fromUserId));
    const existing =
      shared.find((c) => c.id === mine.get("connectionId")) ?? shared.find((c) => c.id === theirs.get("connectionId")) ?? shared[0];
    if (!request.exists) {
      if (existing && mine.get("connectionId") === existing.id && theirs.get("connectionId") === existing.id) return existing.id;
      throw new HttpError(404, "That friend request no longer exists.", "no-request");
    }
    if (!sender.exists) throw new HttpError(404, "That user no longer exists.");
    const cleanUp = () => {
      t.delete(inReq);
      t.delete(db.doc(`users/${fromUserId}/outFriendRequests/${user.uid}`));
      t.delete(db.doc(`users/${fromUserId}/inFriendRequests/${user.uid}`));
      t.delete(db.doc(`users/${user.uid}/outFriendRequests/${fromUserId}`));
    };
    // One connection for each pair: use the one that is there, and write both friend records again in case one is missing.
    const id = existing ? existing.id : connectionRef.id;
    if (!existing) t.set(connectionRef, { users: [user.uid, fromUserId], createdAt: Date.now(), meetInterval: 1 });
    t.set(myFriend, { friendId: fromUserId, connectionId: id });
    t.set(theirFriend, { friendId: user.uid, connectionId: id });
    cleanUp();
    return id;
  });
  return NextResponse.json({ ok: true, connectionId });
});
