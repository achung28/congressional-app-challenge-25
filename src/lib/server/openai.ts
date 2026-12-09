import OpenAI from "openai";
import { HttpError } from "./http";

let client: OpenAI | undefined;

/** Created on first use, so `next build` works without OPENAI_API_KEY. */
export function openai(): OpenAI {
  if (!process.env.OPENAI_API_KEY) throw new HttpError(503, "AI features aren't set up yet.", "ai-not-configured");
  return (client ??= new OpenAI({ apiKey: process.env.OPENAI_API_KEY }));
}

/** Which OpenAI model to use; change it in Vercel with OPENAI_MODEL. It must accept images (for captions). */
export const AI_MODEL = process.env.OPENAI_MODEL || "gpt-4o-mini";

export const AI_DAILY_LIMIT = 30; // per user, ideas + captions together

export function aiError(error: unknown): never {
  if (error instanceof HttpError) throw error;
  console.error("OpenAI API error:", error);
  throw new HttpError(502, "The AI couldn't answer right now. Please try again.");
}
