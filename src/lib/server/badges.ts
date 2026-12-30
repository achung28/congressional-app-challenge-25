// Rules for the longest streak and the badges. No imports, so a test can load this file.

/** Top 10% only counts from this streak on, or everybody would have it on the first days. */
export const TOP_MIN_STREAK = 3;

const count = (n: unknown) => (typeof n === "number" && n > 0 ? n : 0);

/** The longest streak after a meetup. `current` is the streak before it, which may just have ended. */
export function longestAfter(stored: unknown, current: unknown, streak: number): number {
  return Math.max(count(stored), count(current), streak);
}

/** Is `best` among the top 10% of all streaks that still run? Needs at least 10 of them; equal streaks share a place. */
export function inTopTenPercent(best: number, liveStreaks: number[]): boolean {
  if (best < TOP_MIN_STREAK) return false;
  const higher = liveStreaks.filter((s) => s > best).length;
  return higher < Math.floor(liveStreaks.length / 10);
}

/** The 10 and 100 day badges stay for ever. Top 10% is only there while your streak is. */
export function badgesFor(longest: number, bestLive: number, liveStreaks: number[]) {
  return { streak10: longest >= 10, streak100: longest >= 100, top10: inTopTenPercent(bestLive, liveStreaks) };
}
