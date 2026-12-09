import { NextResponse } from "next/server";
import { adminDb } from "@/lib/server/admin";
import { HttpError, readJson, requireUser, route } from "@/lib/server/http";

// POST { fromUserId } → accepts a real pending friend request and creates the friendship.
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
    const [request, sender, existing] = await Promise.all([t.get(inReq), t.get(db.doc(`users/${fromUserId}`)), t.get(myFriend)]);
    if (!request.exists) throw new HttpError(404, "That friend request no longer exists.", "no-request");
    if (!sender.exists) throw new HttpError(404, "That user no longer exists.");
    const cleanUp = () => {
      t.delete(inReq);
      t.delete(db.doc(`users/${fromUserId}/outFriendRequests/${user.uid}`));
      t.delete(db.doc(`users/${fromUserId}/inFriendRequests/${user.uid}`));
      t.delete(db.doc(`users/${user.uid}/outFriendRequests/${fromUserId}`));
    };
    if (existing.exists) {
      cleanUp();
      return String(existing.get("connectionId"));
    }
    t.set(connectionRef, { users: [user.uid, fromUserId], createdAt: Date.now(), meetInterval: 1 });
    t.set(myFriend, { friendId: fromUserId, connectionId: connectionRef.id });
    t.set(theirFriend, { friendId: user.uid, connectionId: connectionRef.id });
    cleanUp();
    return connectionRef.id;
  });
  return NextResponse.json({ ok: true, connectionId });
});
