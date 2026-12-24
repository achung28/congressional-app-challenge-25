import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

// Display names: one line, no runs of spaces, no invisible signs, at most 30 characters.
export const MAX_DISPLAY_NAME = 30

// An emoji (its joiners stay), or a sign that nobody can see: direction and zero-width signs, fillers, control signs, half emoji.
const EMOJI_OR_INVISIBLE =
  /(\p{Extended_Pictographic}[\uFE0F\p{Emoji_Modifier}]?(?:\u200D\p{Extended_Pictographic}[\uFE0F\p{Emoji_Modifier}]?)*)|[\p{Cf}\p{Cc}\p{Cs}\p{Default_Ignorable_Code_Point}\u2800]/gu

export function cleanDisplayName(name: string) {
  const text = name
    .normalize("NFKC")
    .replace(/\s+/g, " ")
    .replace(EMOJI_OR_INVISIBLE, (_, emoji?: string) => emoji ?? "")
    .normalize("NFKC")
    .replace(/\s+/g, " ")
    .trim()
  // Cut between whole characters, so an emoji is never cut in half.
  const characters = typeof Intl.Segmenter === "function" ? Array.from(new Intl.Segmenter().segment(text), (s) => s.segment) : Array.from(text)
  let short = ""
  for (const c of characters) {
    if (short.length + c.length > MAX_DISPLAY_NAME) break
    short += c
  }
  return short.trim()
}
