import { NextResponse } from "next/server";
import { adminAuth, adminDb } from "@/lib/server/admin";
import { HttpError, readJson, requireUser, route } from "@/lib/server/http";
import { handleKey, nameProblem } from "@/lib/server/names";
import { cleanDisplayName } from "@/lib/utils";

// Display names are unique (ignoring upper/lower case), so nobody can take a friend's exact name.
// Each name is held by a doc in "handles"; only this route writes them.

// The starting picture: the initials of the name.
const INITIALS = "https://ui-avatars.com/api/?name=";

// POST { displayName, create? } → create your profile at sign-up (create: true) or change your name.
export const POST = route(async (req) => {
  const user = await requireUser(req);
  const body = await readJson(req);
  const name = typeof body.displayName === "string" ? cleanDisplayName(body.displayName) : "";
  const problem = nameProblem(name);
  if (problem) throw new HttpError(400, problem);
  const db = adminDb();
  const key = handleKey(name);
  const handleRef = db.doc(`handles/${key}`);
  const userRef = db.doc(`users/${user.uid}`);
  const taken = new HttpError(409, "That name is already taken. Please choose another one.", "name-taken");

  // Older accounts were made before names had to be unique: check exact matches too.
  const sameName = await db.collection("users").where("displayName", "==", name).limit(2).get();
  if (sameName.docs.some((d) => d.id !== user.uid)) throw taken;

  await db.runTransaction(async (t) => {
    const [handle, profile] = await Promise.all([t.get(handleRef), t.get(userRef)]);
    if (handle.exists && handle.get("uid") !== user.uid) throw taken;
    if (profile.exists) {
      const oldName = profile.get("displayName");
      if (typeof oldName === "string" && handleKey(oldName) !== key) {
        const oldRef = db.doc(`handles/${handleKey(oldName)}`);
        const old = await t.get(oldRef);
        if (old.exists && old.get("uid") === user.uid) t.delete(oldRef);
      }
      const initials = String(profile.get("avatar") ?? "").startsWith("https://ui-avatars.com/");
      t.update(userRef, { displayName: name, ...(initials && { avatar: INITIALS + encodeURIComponent(name) }) });
    } else {
      if (body.create !== true) throw new HttpError(404, "Profile not found.");
      t.set(userRef, {
        email: user.email || "",
        displayName: name,
        points: 0,
        avatar: INITIALS + encodeURIComponent(name),
      });
    }
    t.set(handleRef, { uid: user.uid, name });
  });
  await adminAuth().updateUser(user.uid, { displayName: name }).catch(() => {});
  return NextResponse.json({ displayName: name });
});
