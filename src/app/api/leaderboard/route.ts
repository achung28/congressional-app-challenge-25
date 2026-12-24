import { NextResponse } from "next/server";
import { Timestamp } from "firebase-admin/firestore";
import { adminDb } from "@/lib/server/admin";
import { requireUser, route } from "@/lib/server/http";
import { safeAvatar } from "@/lib/server/images";

type Entry = { displayName: string; points: number; avatar: string; isMe: boolean };

// GET → top 10 by points and top 10 live streaks. Names, avatars and scores only.
// No account ids: with an id anybody could send that person a friend request. isMe marks your own entry.
export const GET = route(async (req) => {
  const user = await requireUser(req);
  const db = adminDb();
  const toEntry = (d: FirebaseFirestore.DocumentSnapshot): Entry => ({
    displayName: d.get("displayName") || "Unnamed",
    points: typeof d.get("points") === "number" ? d.get("points") : 0,
    avatar: safeAvatar(d.get("avatar")),
    isMe: d.id === user.uid,
  });

  // The range filter keeps only number scores (old text scores can't jump to the top).
  const top = await db.collection("users").where("points", ">=", Number.MIN_SAFE_INTEGER).orderBy("points", "desc").limit(10).get();
  const users = top.docs.map(toEntry);

  // Only streaks that still run are read, so ended ones can't push them out. Sorted here: orderBy("streak") would need its own index.
  const conns = await db.collection("connections").where("streak_expire", ">", Timestamp.now()).get();
  const live = conns.docs
    .filter((c) => typeof c.get("streak") === "number" && c.get("streak") > 0 && Array.isArray(c.get("users")) && c.get("users").length === 2)
    .sort((a, b) => b.get("streak") - a.get("streak"))
    .slice(0, 10);
  const ids = [...new Set(live.flatMap((c) => c.get("users") as string[]))];
  const people = new Map<string, Entry>();
  if (ids.length) (await db.getAll(...ids.map((id) => db.doc(`users/${id}`)))).forEach((d) => d.exists && people.set(d.id, toEntry(d)));
  const streaks = live
    .map((c) => {
      const [a, b] = c.get("users") as string[];
      return { userA: people.get(a), userB: people.get(b), streak: c.get("streak") as number };
    })
    .filter((s) => s.userA && s.userB);

  return NextResponse.json({ users, streaks });
});
