import { NextResponse } from "next/server";
import { readJson, requireUser, route } from "@/lib/server/http";
import { makeQrToken, validCoords } from "@/lib/server/qr";

// POST { lat?, lon? } → a 30-second signed QR token for the signed-in user.
export const POST = route(async (req) => {
  const user = await requireUser(req);
  const { lat, lon } = await readJson(req);
  const token = validCoords(lat, lon) ? makeQrToken(user.uid, lat, lon as number) : makeQrToken(user.uid);
  return NextResponse.json(token);
});
