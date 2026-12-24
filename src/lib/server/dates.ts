// Day maths in the user's own time zone (the server runs in UTC).

export function safeTimeZone(tz: unknown): string {
  if (typeof tz === "string" && tz.length < 64) {
    try {
      new Intl.DateTimeFormat("en-US", { timeZone: tz });
      return tz;
    } catch {}
  }
  return "UTC";
}

/** "YYYY-MM-DD" for the given moment in the given time zone. */
export function dayKey(ms: number, tz: string): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(ms);
}

export function addDays(key: string, days: number): string {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

function offsetMs(ms: number, tz: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit",
  }).formatToParts(ms);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  return Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"), get("second")) - Math.floor(ms / 1000) * 1000;
}

/** The moment local midnight starts on `key` in time zone `tz`. */
export function startOfDay(key: string, tz: string): number {
  const [y, m, d] = key.split("-").map(Number);
  const guess = Date.UTC(y, m - 1, d);
  const first = guess - offsetMs(guess, tz);
  return guess - offsetMs(first, tz);
}

/** When a streak runs out: at the end of the day after `lastDay` or after today, whichever is later, in this time zone. */
export function streakEnd(lastDay: string, now: number, tz: string): number {
  const today = dayKey(now, tz);
  return startOfDay(addDays(lastDay > today ? lastDay : today, 2), tz);
}

/** Full hours (rounded up, 1 to 24) until the daily limits start again at midnight UTC. */
export function hoursToNextUtcDay(ms: number): number {
  return Math.ceil((86400000 - (ms % 86400000)) / 3600000);
}

/**
 * What a meetup at `now` in time zone `tz` does to the streak of two friends.
 * `lastDay` is the local day that was counted last, `lastMs` the time of the last meetup. Today is compared with the later
 * of `lastDay` and the day of `lastMs` in this time zone: another time zone never counts one day twice, and a flight never
 * loses a day. first = nothing to compare with yet; same = that day is counted already; up = the next day; restart = later.
 */
// Where the day that was counted last for two people stays after they removed each other.
export const pairDayPath = (a: string, b: string) => `pairDays/${[a, b].sort().join("_")}`;

// The counted day a new connection starts with: only a day that isn't over yet, so removing each other
// and starting again can't make the same day count twice. A later day starts from zero, as before.
export function dayBeforeRemoval(pairDay: unknown, now: number, tz: string): string | undefined {
  return typeof pairDay === "string" && pairDay >= dayKey(now, tz) ? pairDay : undefined;
}

export function nextStreak(before: { streak?: number; lastDay?: string; lastMs?: number }, now: number, tz: string) {
  const { streak, lastDay, lastMs } = before;
  const today = dayKey(now, tz);
  const lastHere = lastMs === undefined ? "" : dayKey(lastMs, tz);
  const last = lastDay && lastDay > lastHere ? lastDay : lastHere;
  if (!last) return { change: "first" as const, streak: 1, lastDay: today };
  // lastDay only moves when a day is counted, and never back.
  if (today <= last) return { change: "same" as const, streak: streak ?? 1, lastDay: lastDay || last };
  if (today === addDays(last, 1)) return { change: "up" as const, streak: streak === undefined ? 2 : streak + 1, lastDay: today };
  return { change: "restart" as const, streak: 1, lastDay: today, endedStreak: streak !== undefined && streak > 1 ? streak : undefined };
}
