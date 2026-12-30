import { NextResponse } from "next/server";
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { adminDb } from "@/lib/server/admin";
import { HttpError, readJson, requireUser, requireVerifiedEmail, route } from "@/lib/server/http";
import { checkQrAge, metresBetween, QR_TTL_MS, readQrToken, validCoords } from "@/lib/server/qr";
import { allowedDistance, cleanAccuracy } from "@/lib/server/qr-geo";
import { longestAfter } from "@/lib/server/badges";
import { dayBeforeRemoval, nextStreak, pairDayPath, safeTimeZone, streakEnd } from "@/lib/server/dates";

// POST { token, lat, lon, accuracy, tz } → logs a meetup after checking the friend's signed QR code.
// Streaks and points are worked out here, not in the browser.
// Answer: { connectionId, meetupId, streak, streakIncreased, endedStreak? } (endedStreak = the streak above 1 that has just ended).
export const POST = route(async (req) => {
  const user = await requireUser(req);
  requireVerifiedEmail(user);
  const body = await readJson(req);
  const qr = readQrToken(body.token);
  if (qr.u === user.uid) throw new HttpError(400, "That's your own QR code. Scan your friend's code instead.");

  // Each person can use a code once. The same person again (the answer got lost) gets the first answer, even if the code is old by now.
  const db = adminDb();
  const redemptionRef = db.doc(`qrRedemptions/${qr.n}_${user.uid}`);
  const earlier = (await redemptionRef.get()).get("result");
  if (earlier) return NextResponse.json({ ok: true, ...earlier });
  checkQrAge(qr);

  if (!validCoords(body.lat, body.lon)) throw new HttpError(400, "Location is needed to confirm a meetup.", "no-location");
  const lat = body.lat as number;
  const lon = body.lon as number;

  // The friend's location is in the signed code. Both phones must share location, or the meetup doesn't count.
  if (qr.lat === undefined || qr.lon === undefined) {
    throw new HttpError(400, "Your friend's phone needs location turned on to log a meetup.", "no-location");
  }
  if (metresBetween(lat, lon, qr.lat, qr.lon) > allowedDistance(cleanAccuracy(body.accuracy), qr.acc)) {
    throw new HttpError(400, "Too far away from friend.", "too-far");
  }

  const friendLink = await db.doc(`users/${user.uid}/friends/${qr.u}`).get();
  if (!friendLink.exists) throw new HttpError(400, "You need to be friends before logging a meetup.", "not-friends");
  const connectionId = String(friendLink.get("connectionId") || "");
  if (!connectionId) throw new HttpError(400, "Friend not found.");

  const tz = safeTimeZone(body.tz);
  const now = Date.now();
  const connectionRef = db.doc(`connections/${connectionId}`);
  const meetupsRef = connectionRef.collection("meetups");
  const meRef = db.doc(`users/${user.uid}`);
  const friendRef = db.doc(`users/${qr.u}`);
  const pairRef = db.doc(pairDayPath(user.uid, qr.u));

  const result = await db.runTransaction(async (t) => {
    const [redemption, connection, lastSnap, meSnap, friendSnap, pair] = await Promise.all([
      t.get(redemptionRef),
      t.get(connectionRef),
      t.get(meetupsRef.orderBy("timestamp", "desc").limit(1)),
      t.get(meRef),
      t.get(friendRef),
      t.get(pairRef),
    ]);
    if (redemption.exists) return redemption.get("result"); // the same scan was sent twice at once
    const users: string[] = connection.exists ? connection.get("users") || [] : [];
    if (!users.includes(user.uid) || !users.includes(qr.u)) throw new HttpError(400, "Friend not found.");

    const current = typeof connection.get("streak") === "number" ? (connection.get("streak") as number) : undefined;
    const last = lastSnap.docs[0]?.get("timestamp");
    // lastDay and lastMeetAt stay on the connection, so a deleted meetup doesn't make a day count again.
    // Connections from before these fields existed only have their newest meetup.
    const lastDay = connection.get("lastDay") ?? dayBeforeRemoval(pair.get("lastDay"), now, tz);
    const times = [typeof last === "number" ? last : last?.toMillis?.(), connection.get("lastMeetAt")].filter((x) => typeof x === "number");

    // first meetup → nothing yet; same day → no change; next day → streak +1 and points; later → streak back to 1.
    const next = nextStreak(
      { streak: current, lastDay: typeof lastDay === "string" ? lastDay : undefined, lastMs: times.length ? Math.max(...times) : undefined },
      now,
      tz,
    );
    const { streak, endedStreak } = next;
    const streakIncreased = next.change === "up" || next.change === "restart";
    // The scanner earns the streak in points, the friend earns 1. Both keep their longest streak for their profile and badges.
    for (const [ref, snap, points] of [[meRef, meSnap, streak], [friendRef, friendSnap, 1]] as const) {
      if (!snap.exists) continue;
      const longestStreak = longestAfter(snap.get("longestStreak"), current, streak);
      const update = {
        ...(next.change === "up" && { points: FieldValue.increment(points) }),
        ...(longestStreak !== snap.get("longestStreak") && { longestStreak }),
      };
      if (Object.keys(update).length) t.update(ref, update);
    }
    // A day that is counted already can still end later here, after a flight west. The end never moves back.
    const end = streakEnd(next.lastDay, now, tz);
    const endsLater = next.change === "same" && current !== undefined && end > (connection.get("streak_expire")?.toMillis?.() ?? 0);
    t.set(
      connectionRef,
      {
        lastDay: next.lastDay,
        lastMeetAt: now,
        ...(streakIncreased && { streak }),
        ...((streakIncreased || endsLater) && { streak_expire: Timestamp.fromMillis(end) }),
      },
      { merge: true },
    );

    if (pair.exists) t.delete(pairRef); // the connection has the day now
    const meetupRef = meetupsRef.doc();
    t.set(meetupRef, {
      // No coordinates are saved: the location is only used above to check you were together.
      timestamp: now,
      scannedBy: user.uid,
      verifiedBy: "qr+gps",
    });
    const answer = { connectionId, meetupId: meetupRef.id, streak, streakIncreased, ...(endedStreak && { endedStreak }) };
    // uid and owner are needed to delete an account.
    t.set(redemptionRef, { uid: user.uid, owner: qr.u, at: now, result: answer, expireAt: Timestamp.fromMillis(now + QR_TTL_MS + 86400000) });
    return answer;
  });

  return NextResponse.json({ ok: true, ...result });
});
