import { NextResponse } from "next/server";
import { HttpError, readJson, requireUser, requireVerifiedEmail, route } from "@/lib/server/http";
import { makeQrToken, validCoords } from "@/lib/server/qr";

// POST { lat, lon, accuracy } → a 30-second signed QR token for the signed-in user.
// Location is required: a meetup only counts when both phones are close together (allowedDistance in qr-geo.ts).
// A meetup also needs two confirmed emails. The one who shows the code is asked here, on their own phone.
export const POST = route(async (req) => {
  const user = await requireUser(req);
  requireVerifiedEmail(user);
  const { lat, lon, accuracy } = await readJson(req);
  if (!validCoords(lat, lon)) throw new HttpError(400, "Turn on location to show your QR code.", "no-location");
  const token = makeQrToken(user.uid, lat, lon as number, accuracy);
  return NextResponse.json(token);
});
