import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

// Display names: one line, no runs of spaces, no invisible signs, at most 30 characters.
export const MAX_DISPLAY_NAME = 30
// The short text about yourself on your profile. Only friends see it.
export const MAX_BIO = 150

// An emoji (its joiners stay), or a sign that nobody can see: direction and zero-width signs, fillers, control signs, half emoji.
const EMOJI_OR_INVISIBLE =
  /(\p{Extended_Pictographic}[\uFE0F\p{Emoji_Modifier}]?(?:\u200D\p{Extended_Pictographic}[\uFE0F\p{Emoji_Modifier}]?)*)|[\p{Cf}\p{Cc}\p{Cs}\p{Default_Ignorable_Code_Point}\u2800]/gu

export const cleanDisplayName = (name: string) => cleanLine(name, MAX_DISPLAY_NAME)
export const cleanBio = (bio: string) => cleanLine(bio, MAX_BIO)

function cleanLine(input: string, max: number) {
  const text = input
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
    if (short.length + c.length > max) break
    short += c
  }
  return short.trim()
}
