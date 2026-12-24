// Signed, short-lived QR codes for meetups. Each friend can use a code once.
// The server signs { user, time, location, nonce }; a phone can't make one up or change the time.
import { createHash, createHmac, randomBytes, timingSafeEqual } from "crypto";
import { serviceAccount } from "./admin";
import { HttpError } from "./http";
import { cleanAccuracy, coord, geoMask, uncoord } from "./qr-geo";

export const QR_TTL_MS = 30_000;
const PREFIX = "UR4";

export type QrPayload = { u: string; t: number; n: string; lat?: number; lon?: number; acc: number };

function secret(): string {
  if (process.env.QR_SIGNING_SECRET) return process.env.QR_SIGNING_SECRET;
  const sa = serviceAccount();
  if (sa) return createHash("sha256").update("unreel-qr:" + sa.private_key).digest("hex");
  if (process.env.FIRESTORE_EMULATOR_HOST) return "emulator-only-qr-secret";
  throw new Error("No QR signing secret: set FIREBASE_SERVICE_ACCOUNT or QR_SIGNING_SECRET.");
}

// 128-bit HMAC-SHA256 tag: plenty for a code that lives 30 seconds, and it keeps the QR code small.
const sign = (body: string) => createHmac("sha256", secret()).update(body).digest().subarray(0, 16).toString("base64url");

// Compact text so the QR code stays easy to scan:
// UR4.<uid>.<time base36>.<nonce>.<lat, hidden>.<lon, hidden>.<how rough the location is, metres>.<signature>
export function makeQrToken(uid: string, lat?: number, lon?: number, accuracy?: unknown): { token: string; expiresAt: number } {
  const t = Date.now();
  const n = randomBytes(8).toString("base64url");
  const [latMask, lonMask] = geoMask(secret(), n);
  const hasGeo = lat !== undefined && lon !== undefined;
  const body = [PREFIX, uid, t.toString(36), n, coord(latMask, hasGeo ? lat : undefined), coord(lonMask, hasGeo ? lon : undefined), cleanAccuracy(accuracy).toString(36)].join(".");
  return { token: `${body}.${sign(body)}`, expiresAt: t + QR_TTL_MS };
}

/** Checks the signature only: call checkQrAge before the code is used for a new meetup. */
export function readQrToken(token: unknown): QrPayload {
  const invalid = new HttpError(400, "This isn't an UnReel QR code.", "qr-invalid");
  if (typeof token !== "string" || token.length > 300) throw invalid;
  const parts = token.split(".");
  if (parts.length !== 8 || parts[0] !== PREFIX) throw invalid;
  const body = parts.slice(0, 7).join(".");
  const expected = Buffer.from(sign(body));
  const given = Buffer.from(parts[7]);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) throw invalid;
  const [, u, t36, n, la, lo, ac] = parts;
  const [latMask, lonMask] = geoMask(secret(), n);
  const p: QrPayload = { u, t: parseInt(t36, 36), n, lat: uncoord(latMask, la), lon: uncoord(lonMask, lo), acc: cleanAccuracy(parseInt(ac, 36)) };
  if (!/^[A-Za-z0-9_-]{1,128}$/.test(u) || !Number.isFinite(p.t) || !/^[A-Za-z0-9_-]{8,}$/.test(n)) throw invalid;
  if ((p.lat === undefined) !== (p.lon === undefined)) throw invalid;
  return p;
}

export function checkQrAge(p: QrPayload) {
  const age = Date.now() - p.t;
  if (age > QR_TTL_MS) throw new HttpError(400, "QR code expired. Ask your friend to show it again.", "qr-expired");
  if (age < -5_000) throw new HttpError(400, "This isn't an UnReel QR code.", "qr-invalid"); // issued "in the future": clock tricks
}

/** Distance in metres between two points (haversine). */
export function metresBetween(lat1: number, lon1: number, lat2: number, lon2: number) {
  const R = 6_371_000;
  const rad = (d: number) => (d * Math.PI) / 180;
  const a =
    Math.sin(rad(lat2 - lat1) / 2) ** 2 +
    Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(rad(lon2 - lon1) / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

export function validCoords(lat: unknown, lon: unknown): lat is number {
  return (
    typeof lat === "number" && typeof lon === "number" &&
    Number.isFinite(lat) && Number.isFinite(lon) &&
    Math.abs(lat) <= 90 && Math.abs(lon) <= 180
  );
}
