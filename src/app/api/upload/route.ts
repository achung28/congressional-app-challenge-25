import { NextResponse } from "next/server";
import { giveBackDailyQuota, HttpError, readJson, requireUser, requireVerifiedEmail, route, useDailyQuota } from "@/lib/server/http";
import { imgbbAtFault, isPhoto } from "@/lib/server/photo-checks";
import { PHOTOS_ON } from "@/lib/features";

// Photos (meetup selfies, avatars) are uploaded to imgbb from the server, so the imgbb key never reaches the browser.
const MAX_CHARS = 4_000_000; // ~3 MB image; Vercel caps request bodies at 4.5 MB
const UPLOAD_DAILY_LIMIT = 50;

export const POST = route(async (req) => {
  // Also stops a page that was open before photos were switched off.
  if (!PHOTOS_ON) throw new HttpError(503, "Photos are switched off for now.", "photos-off");
  const user = await requireUser(req);
  requireVerifiedEmail(user);
  const body = await readJson(req);
  const image = typeof body.image === "string" ? body.image : "";
  const match = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(image);
  if (!match || !isPhoto(match[2])) throw new HttpError(400, "Please choose a JPG, PNG or WebP photo.");
  if (image.length > MAX_CHARS) throw new HttpError(413, "That photo is too big. Please try a smaller one.");

  const key = process.env.IMGBB_API_KEY;
  if (!key) throw new HttpError(503, "Photo uploads aren't set up yet.", "upload-not-configured");
  const quotaRef = await useDailyQuota(user.uid, "upload", UPLOAD_DAILY_LIMIT);

  const form = new FormData();
  form.append("key", key);
  form.append("image", match[2]);
  let url: unknown;
  let ourFault = false; // imgbb or our key failed, not the picture
  try {
    const res = await fetch(process.env.IMGBB_UPLOAD_URL || "https://api.imgbb.com/1/upload", { method: "POST", body: form });
    const answer = await res.json().catch(() => null);
    url = answer?.data?.url;
    if (typeof url !== "string" || !url.startsWith("https://i.ibb.co/")) {
      const reason = String(answer?.error?.message ?? "no error text").replaceAll(key, "***").slice(0, 200);
      console.error("imgbb upload failed:", res.status, reason);
      ourFault = imgbbAtFault(res.status, reason);
    }
  } catch (err) {
    console.error("imgbb upload failed:", err instanceof Error ? err.message : err);
    ourFault = true;
  }
  if (ourFault) await giveBackDailyQuota(quotaRef).catch(console.error);
  if (typeof url !== "string" || !url.startsWith("https://i.ibb.co/")) {
    throw new HttpError(502, "The upload didn't work. Please try again.");
  }
  return NextResponse.json({ url });
});
