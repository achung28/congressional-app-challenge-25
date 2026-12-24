// Sending a friend request (used by Add Friend and by friend links). The rules check the other person exists.
import { doc, getDoc, setDoc, writeBatch } from "firebase/firestore";
import { db } from "@/app/firebaseConfig";
import { withTimeout } from "@/lib/loading";
import { runSendRequest, type SendRequestResult } from "@/lib/send-request";

export async function sendFriendRequest(fromId: string, toId: string): Promise<SendRequestResult> {
  if (fromId === toId) return "self";
  const now = Date.now();
  const mine = doc(db, `users/${fromId}/outFriendRequests`, toId);
  const theirs = doc(db, `users/${toId}/inFriendRequests`, fromId);
  const mineData = { status: "pending", sentAt: now };
  const theirsData = { status: "pending", receivedAt: now };
  // Without a connection a write waits for ever, so this gives up after a while.
  return withTimeout(runSendRequest({
    isFriend: async () => (await getDoc(doc(db, `users/${fromId}/friends`, toId))).exists(),
    isAsked: async () => (await getDoc(mine)).exists(),
    // Both records or neither: a request must never reach only one of the two lists.
    writeBoth: () => writeBatch(db).set(mine, mineData).set(theirs, theirsData).commit(),
    writeMine: () => setDoc(mine, mineData),
    writeTheirs: () => setDoc(theirs, theirsData),
  }));
}
