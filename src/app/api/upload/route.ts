import { NextResponse } from "next/server";
import { HttpError, readJson, requireUser, route, useDailyQuota } from "@/lib/server/http";

// Photos (meetup selfies, avatars) are uploaded to imgbb from the server, so the imgbb key never reaches the browser.
const MAX_CHARS = 4_000_000; // ~3 MB image; Vercel caps request bodies at 4.5 MB
const UPLOAD_DAILY_LIMIT = 50;

export const POST = route(async (req) => {
  const user = await requireUser(req);
  const body = await readJson(req);
  const image = typeof body.image === "string" ? body.image : "";
  const match = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(image);
  if (!match) throw new HttpError(400, "Please choose a JPG, PNG or WebP photo.");
  if (image.length > MAX_CHARS) throw new HttpError(413, "That photo is too big. Please try a smaller one.");

  const key = process.env.IMGBB_API_KEY;
  if (!key) throw new HttpError(503, "Photo uploads aren't set up yet.", "upload-not-configured");
  await useDailyQuota(user.uid, "upload", UPLOAD_DAILY_LIMIT);

  const form = new FormData();
  form.append("key", key);
  form.append("image", match[2]);
  let url: unknown;
  try {
    const res = await fetch(process.env.IMGBB_UPLOAD_URL || "https://api.imgbb.com/1/upload", { method: "POST", body: form });
    url = (await res.json())?.data?.url;
  } catch (err) {
    console.error("imgbb upload failed:", err instanceof Error ? err.message : err);
  }
  if (typeof url !== "string" || !url.startsWith("https://i.ibb.co/")) {
    throw new HttpError(502, "The upload didn't work. Please try again.");
  }
  return NextResponse.json({ url });
});
