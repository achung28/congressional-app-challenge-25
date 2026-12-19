import { NextResponse } from "next/server";
import { HttpError, readJson, requireUser, route } from "@/lib/server/http";
import { makeQrToken, validCoords } from "@/lib/server/qr";

// POST { lat, lon } → a 30-second signed QR token for the signed-in user.
// Location is required: a meetup only counts when both phones are within 100 m.
export const POST = route(async (req) => {
  const user = await requireUser(req);
  const { lat, lon } = await readJson(req);
  if (!validCoords(lat, lon)) throw new HttpError(400, "Turn on location to show your QR code.", "no-location");
  const token = makeQrToken(user.uid, lat, lon as number);
  return NextResponse.json(token);
});
