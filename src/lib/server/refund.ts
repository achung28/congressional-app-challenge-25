import OpenAI from "openai";

/** True when an AI failure was not the user's doing, so the daily try is given back:
 *  OpenAI unreachable, rate-limited (429) or down (5xx), or the AI not set up here.
 *  Never for bad requests, unreadable or empty answers. */
export function refundable(error: unknown): boolean {
  if (error instanceof OpenAI.APIConnectionError) return true;
  if (error instanceof OpenAI.APIError) return error.status === 429 || (error.status ?? 0) >= 500;
  return (error as { code?: unknown } | null)?.code === "ai-not-configured";
}
