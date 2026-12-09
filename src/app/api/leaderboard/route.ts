import { NextResponse } from "next/server";
import { adminDb } from "@/lib/server/admin";
import { requireUser, route } from "@/lib/server/http";
import { safeAvatar } from "@/lib/server/images";

type Entry = { id: string; displayName: string; points: number; avatar: string };

// GET → top 10 by points and top 10 live streaks. Names, avatars and scores only.
export const GET = route(async (req) => {
  await requireUser(req);
  const db = adminDb();
  const toEntry = (d: FirebaseFirestore.DocumentSnapshot): Entry => ({
    id: d.id,
    displayName: d.get("displayName") || "Unnamed",
    points: typeof d.get("points") === "number" ? d.get("points") : 0,
    avatar: safeAvatar(d.get("avatar")),
  });

  // The range filter keeps only number scores (old text scores can't jump to the top).
  const top = await db.collection("users").where("points", ">=", Number.MIN_SAFE_INTEGER).orderBy("points", "desc").limit(10).get();
  const users = top.docs.map(toEntry);

  const now = Date.now();
  const conns = await db.collection("connections").where("streak", ">", 0).orderBy("streak", "desc").limit(50).get();
  const live = conns.docs
    .filter((c) => {
      const exp = c.get("streak_expire");
      const ms = typeof exp?.toMillis === "function" ? exp.toMillis() : typeof exp === "number" ? exp : 0;
      return ms > now && Array.isArray(c.get("users")) && c.get("users").length === 2;
    })
    .slice(0, 10);
  const ids = [...new Set(live.flatMap((c) => c.get("users") as string[]))];
  const people = new Map<string, Entry>();
  if (ids.length) (await db.getAll(...ids.map((id) => db.doc(`users/${id}`)))).forEach((d) => d.exists && people.set(d.id, toEntry(d)));
  const streaks = live
    .map((c) => {
      const [a, b] = c.get("users") as string[];
      return { id: c.id, userA: people.get(a), userB: people.get(b), streak: c.get("streak") as number };
    })
    .filter((s) => s.userA && s.userB);

  return NextResponse.json({ users, streaks });
});
