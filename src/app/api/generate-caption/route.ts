import { NextResponse } from 'next/server';
import { HttpError, readJson, requireUser, requireVerifiedEmail, route, useDailyQuota, giveBackDailyQuota } from '@/lib/server/http';
import { refundable } from '@/lib/server/refund';
import { AI_DAILY_LIMIT, aiError, aiOptions, openai } from '@/lib/server/openai';
import { PHOTOS_ON } from '@/lib/features';

const MAX_IMAGE_CHARS = 3_000_000; // about a 2 MB photo as a data URL

// POST { imageUrl } → a one-line caption. Only the selfie just taken (data URL) or our own image host.
export const POST = route(async (req) => {
  if (!PHOTOS_ON) throw new HttpError(503, 'Photos are switched off for now.', 'photos-off');
  const user = await requireUser(req);
  requireVerifiedEmail(user);
  const { imageUrl } = await readJson(req);
  const ok =
    typeof imageUrl === 'string' && imageUrl.length <= MAX_IMAGE_CHARS &&
    (/^data:image\/(jpeg|png|webp);base64,/.test(imageUrl) || /^https:\/\/i\.ibb\.co\//.test(imageUrl));
  if (!ok) throw new HttpError(400, 'Please take a selfie first.');
  const quotaRef = await useDailyQuota(user.uid, 'ai', AI_DAILY_LIMIT);

  try {

    const completion = await openai().chat.completions.create({
      ...aiOptions(60),
      messages: [
        {
          role: "system",
          content: "You are an AI assistant for a social app called UnReel. Your task is to generate a short, fun, and friendly caption for a selfie that friends have taken together during a meetup. The caption should be one sentence and celebrate their friendship or the activity they're doing. Be creative and positive. Do not include hashtags."
        },
        {
          role: "user",
          content: [
            {
              type: "text",
              text: "Write a caption for this photo."
            },
            {
              type: "image_url",
              image_url: {
                "url": imageUrl
              }
            }
          ]
        }
      ],
    });

    const caption = completion.choices[0]?.message?.content?.trim();
    if (!caption) throw new HttpError(502, 'Failed to generate caption.');
    return NextResponse.json({ caption: caption.slice(0, 300) });
  } catch (error) {
    if (refundable(error)) await giveBackDailyQuota(quotaRef).catch(console.error);
    aiError(error);
  }
});
