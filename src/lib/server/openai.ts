import OpenAI from "openai";
import { HttpError } from "./http";

let client: OpenAI | undefined;

/** Created on first use, so `next build` works without OPENAI_API_KEY. */
export function openai(): OpenAI {
  if (!process.env.OPENAI_API_KEY) throw new HttpError(503, "AI features aren't set up yet.", "ai-not-configured");
  return (client ??= new OpenAI({ apiKey: process.env.OPENAI_API_KEY }));
}

/**
 * Which OpenAI model to use; change it in Vercel with OPENAI_MODEL. It must accept images (for captions).
 * gpt-4o-mini is switched off by OpenAI on 14 January 2027; until then OPENAI_MODEL=gpt-4o-mini is the way back.
 */
export const AI_MODEL = process.env.OPENAI_MODEL || "gpt-6-luna";

/** gpt-3.5, gpt-4, gpt-4o and gpt-4.1 take the old parameter names. gpt-6-luna and anything newer gets the new ones. */
const isOldModel = (model: string) => /^gpt-(3|4)/.test(model);

const IDEAS_SCHEMA = {
  type: "object",
  properties: {
    summary: { type: "string" },
    ideas: { type: "array", items: { type: "string" } },
  },
  required: ["summary", "ideas"],
  additionalProperties: false,
};

/**
 * The model-specific part of a chat request, so the routes don't care which model is set.
 * gpt-6-luna: no thinking (it would eat the small token limit), max_completion_tokens, no temperature,
 * JSON answers as json_schema. Older models (gpt-4o-mini): temperature, max_tokens, json_object.
 */
export function aiOptions(maxTokens: number, json = false, model = AI_MODEL) {
  if (!isOldModel(model)) {
    return {
      model,
      reasoning_effort: "none" as const,
      max_completion_tokens: maxTokens,
      ...(json && {
        response_format: {
          type: "json_schema" as const,
          json_schema: { name: "meetup_ideas", strict: true, schema: IDEAS_SCHEMA },
        },
      }),
    };
  }
  return {
    model,
    temperature: 0.7,
    max_tokens: maxTokens,
    ...(json && { response_format: { type: "json_object" as const } }),
  };
}

export const AI_DAILY_LIMIT = 30; // per user, ideas + captions together

export function aiError(error: unknown): never {
  if (error instanceof HttpError) throw error;
  console.error("OpenAI API error:", error);
  throw new HttpError(502, "The AI couldn't answer right now. Please try again.");
}
