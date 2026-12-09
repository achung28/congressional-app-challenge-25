import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

// Display names: one line, no runs of spaces, at most 30 characters.
export const MAX_DISPLAY_NAME = 30

export function cleanDisplayName(name: string) {
  return name.trim().replace(/\s+/g, " ").slice(0, MAX_DISPLAY_NAME)
}
