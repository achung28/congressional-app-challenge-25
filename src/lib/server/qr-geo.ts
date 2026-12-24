// Hides the location inside a meetup QR code, so a photo of the code doesn't show where you are.
import { createHmac } from "crypto";

// Two secret numbers, different for every code: only the server can work them out from the code's one-time number.
export function geoMask(secret: string, nonce: string): [number, number] {
  const h = createHmac("sha256", secret).update("geo:" + nonce).digest();
  return [h.readInt32BE(0), h.readInt32BE(4)];
}

// A coordinate ×1e4 (steps of about 11 m), mixed (XOR) with its secret number; mixing again gives it back. "" = no location.
export const coord = (mask: number, x?: number) => (x === undefined ? "" : ((Math.round(x * 1e4) ^ mask) >>> 0).toString(36));
export const uncoord = (mask: number, s: string) => (s === "" ? undefined : (parseInt(s, 36) ^ mask) / 1e4);

/** How rough a phone says its location is, in whole metres. Missing or odd values count as exact. */
export const cleanAccuracy = (x: unknown) => (typeof x === "number" && Number.isFinite(x) && x > 0 ? Math.min(Math.round(x), 1000) : 0);

/** How far apart the two phones may be: 100 m plus the roughness of both locations, never more than 250 m. */
export const allowedDistance = (mine: number, friends: number) => Math.min(250, 100 + mine + friends);
