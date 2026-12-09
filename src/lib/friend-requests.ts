// Sending a friend request (used by Add Friend and by friend links). The rules check the other person exists.
import { doc, getDoc, setDoc } from "firebase/firestore";
import { db } from "@/app/firebaseConfig";

export type SendRequestResult = "sent" | "already-friends" | "self";

export async function sendFriendRequest(fromId: string, toId: string): Promise<SendRequestResult> {
  if (fromId === toId) return "self";
  const friendDoc = await getDoc(doc(db, `users/${fromId}/friends`, toId));
  if (friendDoc.exists()) return "already-friends";
  const now = Date.now();
  await setDoc(doc(db, `users/${fromId}/outFriendRequests`, toId), { status: "pending", sentAt: now });
  await setDoc(doc(db, `users/${toId}/inFriendRequests`, fromId), { status: "pending", receivedAt: now });
  return "sent";
}
