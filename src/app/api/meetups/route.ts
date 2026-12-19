import { NextResponse } from "next/server";
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { adminDb } from "@/lib/server/admin";
import { HttpError, readJson, requireUser, requireVerifiedEmail, route } from "@/lib/server/http";
import { metresBetween, QR_TTL_MS, readQrToken, validCoords } from "@/lib/server/qr";
import { addDays, dayKey, safeTimeZone, startOfDay } from "@/lib/server/dates";

const MAX_DISTANCE_M = 100; // about the old 0.0009° check

// POST { token, lat, lon, tz } → logs a meetup after checking the friend's signed QR code.
// Streaks and points are worked out here, not in the browser.
export const POST = route(async (req) => {
  const user = await requireUser(req);
  requireVerifiedEmail(user);
  const body = await readJson(req);
  const qr = readQrToken(body.token);
  if (qr.u === user.uid) throw new HttpError(400, "That's your own QR code. Scan your friend's code instead.");
  if (!validCoords(body.lat, body.lon)) throw new HttpError(400, "Location is needed to confirm a meetup.", "no-location");
  const lat = body.lat as number;
  const lon = body.lon as number;

  // The friend's location is in the signed code. Both phones must share location, or the meetup doesn't count.
  if (qr.lat === undefined || qr.lon === undefined) {
    throw new HttpError(400, "Your friend's phone needs location turned on to log a meetup.", "no-location");
  }
  if (metresBetween(lat, lon, qr.lat, qr.lon) > MAX_DISTANCE_M) {
    throw new HttpError(400, "Too far away from friend.", "too-far");
  }

  const db = adminDb();
  const friendLink = await db.doc(`users/${user.uid}/friends/${qr.u}`).get();
  if (!friendLink.exists) throw new HttpError(400, "You need to be friends before logging a meetup.", "not-friends");
  const connectionId = String(friendLink.get("connectionId") || "");
  if (!connectionId) throw new HttpError(400, "Friend not found.");

  const tz = safeTimeZone(body.tz);
  const now = Date.now();
  const connectionRef = db.doc(`connections/${connectionId}`);
  const meetupsRef = connectionRef.collection("meetups");
  const redemptionRef = db.doc(`qrRedemptions/${qr.n}`);
  const meRef = db.doc(`users/${user.uid}`);
  const friendRef = db.doc(`users/${qr.u}`);

  const result = await db.runTransaction(async (t) => {
    const [redemption, connection, lastSnap, meSnap, friendSnap] = await Promise.all([
      t.get(redemptionRef),
      t.get(connectionRef),
      t.get(meetupsRef.orderBy("timestamp", "desc").limit(1)),
      t.get(meRef),
      t.get(friendRef),
    ]);
    if (redemption.exists) throw new HttpError(400, "This QR code was already used. Ask your friend to show it again.", "qr-used");
    const users: string[] = connection.exists ? connection.get("users") || [] : [];
    if (!users.includes(user.uid) || !users.includes(qr.u)) throw new HttpError(400, "Friend not found.");

    const today = dayKey(now, tz);
    const yesterday = addDays(today, -1);
    const expire = Timestamp.fromMillis(startOfDay(addDays(today, 2), tz));
    const current = typeof connection.get("streak") === "number" ? (connection.get("streak") as number) : undefined;
    const last = lastSnap.docs[0]?.get("timestamp");
    const lastMs = typeof last === "number" ? last : last?.toMillis?.();

    // Same rules as before, just run on the server:
    // first meetup → nothing yet; same day → no change; yesterday → streak +1 and points; older → streak back to 1.
    let streak = 1;
    let streakIncreased = false;
    if (lastMs !== undefined) {
      const lastDay = dayKey(lastMs, tz);
      if (lastDay === today) {
        streak = current ?? 1;
      } else if (lastDay === yesterday) {
        streak = current !== undefined ? current + 1 : 2;
        streakIncreased = true;
        if (meSnap.exists) t.update(meRef, { points: FieldValue.increment(streak) });
        if (friendSnap.exists) t.update(friendRef, { points: FieldValue.increment(1) });
        t.set(connectionRef, { streak, streak_expire: expire }, { merge: true });
      } else {
        streak = 1;
        streakIncreased = true;
        t.set(connectionRef, { streak: 1, streak_expire: expire }, { merge: true });
      }
    }

    const meetupRef = meetupsRef.doc();
    t.set(meetupRef, {
      // No coordinates are saved: the location is only used above to check you were together.
      timestamp: now,
      scannedBy: user.uid,
      verifiedBy: "qr+gps",
    });
    t.set(redemptionRef, { uid: user.uid, owner: qr.u, at: now, expireAt: Timestamp.fromMillis(now + QR_TTL_MS + 86400000) });
    return { streak, streakIncreased, meetupId: meetupRef.id };
  });

  return NextResponse.json({ ok: true, connectionId, ...result });
});
