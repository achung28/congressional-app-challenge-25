import { NextResponse } from "next/server";
import { Timestamp } from "firebase-admin/firestore";
import { adminDb } from "@/lib/server/admin";
import { badgesFor, longestAfter } from "@/lib/server/badges";
import { HttpError, readJson, requireUser, route } from "@/lib/server/http";
import type { ProfileStats } from "@/lib/profile-stats";

// POST { friendId? } → bio, longest streak and badges: your own, or those of a friend.
export const POST = route(async (req) => {
  const user = await requireUser(req);
  const { friendId } = await readJson(req);
  if (friendId !== undefined && (typeof friendId !== "string" || !friendId || friendId.includes("/"))) {
    throw new HttpError(400, "Bad request.");
  }
  const db = adminDb();
  const uid = (friendId as string | undefined) ?? user.uid;
  const mine = await db.collection(`users/${user.uid}/friends`).listDocuments();
  if (friendId !== undefined && !mine.some((f) => f.id === friendId)) throw new HttpError(403, "You can only see this for your friends.", "not-friends");

  const [profile, live, theirs] = await Promise.all([
    db.doc(`users/${uid}`).get(),
    db.collection("connections").where("streak_expire", ">", Timestamp.now()).select("users", "streak").get(),
    friendId === undefined ? [] : db.collection(`users/${uid}/friends`).listDocuments(),
  ]);
  if (!profile.exists) throw new HttpError(404, "Profile not found.");
  // After a change of email the profile still has the old address.
  if (friendId === undefined && user.email && profile.get("email") !== user.email) await profile.ref.update({ email: user.email });

  const running = live.docs.filter((c) => typeof c.get("streak") === "number" && c.get("streak") > 0);
  const best = Math.max(0, ...running.filter((c) => c.get("users")?.includes(uid)).map((c) => c.get("streak") as number));
  const longestStreak = longestAfter(profile.get("longestStreak"), best, 0);
  const myFriends = new Set(mine.map((f) => f.id));
  const answer: ProfileStats = {
    bio: typeof profile.get("bio") === "string" ? profile.get("bio") : "",
    longestStreak,
    badges: badgesFor(longestStreak, best, running.map((c) => c.get("streak") as number)),
    ...(friendId === undefined ? { friends: mine.length } : { friendsInCommon: theirs.filter((f) => myFriends.has(f.id)).length }),
  };
  return NextResponse.json(answer);
});
