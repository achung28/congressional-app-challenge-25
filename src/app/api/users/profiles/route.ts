import { NextResponse } from "next/server";
import { adminAuth, adminDb } from "@/lib/server/admin";
import { HttpError, readJson, requireUser, route } from "@/lib/server/http";
import { safeAvatar } from "@/lib/server/images";

// POST { ids } → name + avatar for people linked to you (friends and friend requests).
// The real sign-in email is added only for people who sent YOU a request, so you can tell who it really is.
export const POST = route(async (req) => {
  const user = await requireUser(req);
  const { ids } = await readJson(req);
  if (!Array.isArray(ids) || ids.length > 100 || !ids.every((id) => typeof id === "string" && id && !id.includes("/"))) {
    throw new HttpError(400, "Bad request.");
  }
  const db = adminDb();
  const me = db.doc(`users/${user.uid}`);
  const [friends, incoming, outgoing] = await Promise.all([
    me.collection("friends").listDocuments(),
    me.collection("inFriendRequests").listDocuments(),
    me.collection("outFriendRequests").listDocuments(),
  ]);
  const incomingIds = new Set(incoming.map((d) => d.id));
  const allowed = new Set([...friends.map((d) => d.id), ...incomingIds, ...outgoing.map((d) => d.id)]);
  const wanted = [...new Set(ids as string[])].filter((id) => allowed.has(id));
  if (wanted.length === 0) return NextResponse.json({ profiles: [] });

  const docs = await db.getAll(...wanted.map((id) => db.doc(`users/${id}`)));
  const profiles = await Promise.all(
    docs.map(async (d) => {
      const p: { id: string; exists: boolean; displayName: string; avatar: string; email?: string; emailVerified?: boolean } = {
        id: d.id,
        exists: d.exists,
        displayName: (d.exists && d.get("displayName")) || "Unnamed",
        avatar: safeAvatar(d.exists ? d.get("avatar") : ""),
      };
      if (incomingIds.has(d.id)) {
        try {
          const account = await adminAuth().getUser(d.id);
          p.email = account.email;
          p.emailVerified = account.emailVerified; // anyone can sign up with somebody else's address
        } catch {}
      }
      return p;
    }),
  );
  return NextResponse.json({ profiles });
});
