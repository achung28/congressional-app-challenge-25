import { NextResponse } from 'next/server';
import { HttpError, readJson, requireUser, requireVerifiedEmail, route, useDailyQuota, giveBackDailyQuota } from '@/lib/server/http';
import { refundable } from '@/lib/server/refund';
import { AI_DAILY_LIMIT, aiError, aiOptions, openai } from '@/lib/server/openai';
import { safeTimeZone } from '@/lib/server/dates';

// POST { friendName, meetups, tz } → meetup ideas. Signed-in users only, with a daily limit.
export const POST = route(async (req) => {
  const user = await requireUser(req);
  requireVerifiedEmail(user);
  const body = await readJson(req);
  if (typeof body.friendName !== 'string' || !body.friendName.trim() || !Array.isArray(body.meetups)) {
    throw new HttpError(400, 'friendName and meetups are required.');
  }
  const friendName = body.friendName.trim().slice(0, 30);
  const meetups = body.meetups.slice(0, 20).map((m: any) => ({
    caption: typeof m?.caption === 'string' ? m.caption.slice(0, 300) : '',
    timestamp: typeof m?.timestamp === 'number' ? m.timestamp : 0,
  }));
  const quotaRef = await useDailyQuota(user.uid, 'ai', AI_DAILY_LIMIT);

  try {

    const timeZone = safeTimeZone(body.tz); // the user's own day, not the server's
    const today = new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone });

    let history = "Here are the last 20 meetups:\n";
    if (meetups.length > 0) {
      history += meetups
        .map((m: { caption: string; timestamp: number }) => {
          const date = new Date(m.timestamp).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone });
          return m.caption ? `- ${date}: ${m.caption}` : `- ${date}`;
        })
        .join('\n');
    } else {
      history = "There are no past meetups on record.";
    }

    const completion = await openai().chat.completions.create({
      ...aiOptions(250, true),
      messages: [
        {
          role: "system",
          content: `You are a helpful and creative friend, suggesting activities for a user and their friend, ${friendName}. Your goal is to foster their real-world friendship.
- Today's date is ${today}.
- Analyze their past meetups to find patterns (e.g., "You seem to enjoy hiking," "You often grab coffee").
- Some meetups only have a date. Never guess what they did on those days.
- Return a JSON object with two keys: "summary" and "ideas".
- The "summary" should be a short, friendly, 1-2 sentence analysis of their meetup history.
- The "ideas" should be an array of three unique and actionable suggestion strings.
- If they have no history, the summary should be an encouraging welcome, and the ideas should be simple first-time meetups.`
        },
        {
          role: "user",
          content: `Here is my meetup history with ${friendName}:\n${history}\n\nBased on our history, what should we do next? Please return the response as a JSON object with a "summary" and an "ideas" array.`
        }
      ],
    });

    const content = completion.choices[0]?.message?.content;
    const parsed = content ? JSON.parse(content) : null;
    if (!parsed || typeof parsed.summary !== 'string' || !Array.isArray(parsed.ideas)) {
      throw new HttpError(502, 'Failed to generate ideas.');
    }
    return NextResponse.json({ summary: parsed.summary, ideas: parsed.ideas.slice(0, 3).map(String) });
  } catch (error) {
    if (refundable(error)) await giveBackDailyQuota(quotaRef).catch(console.error);
    aiError(error);
  }
});
