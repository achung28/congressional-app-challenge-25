// Small helpers for loading data from the database and our API routes. No imports, so tests can load this file.

export const TIME_LIMIT_MS = 15000;

/** Gives up waiting after `ms`: without a connection a database write waits for ever. */
export function withTimeout<T>(work: Promise<T>, ms = TIME_LIMIT_MS): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  const limit = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(Object.assign(new Error("No answer in time."), { code: "timeout" })), ms);
  });
  return Promise.race([work, limit]).finally(() => clearTimeout(timer));
}

/** True when the server couldn't be reached, false when it answered with an error. */
export function isConnectionError(err: unknown): boolean {
  const code = err && typeof err === "object" && "code" in err ? err.code : "";
  return code === "unavailable" || code === "deadline-exceeded" || code === "timeout";
}

/** The message for a database write that failed. After a time-out it still waits in this page and runs later. */
export function writeErrorText(err: unknown, text: string): string {
  const waiting = (err as { code?: unknown } | null)?.code === "timeout";
  return waiting ? "No connection. If you keep UnReel open, this will be done when you're back online." : text;
}

/** Loads in groups of `size` ids. A group that fails doesn't take the others away; `failed` says that one did. */
export async function loadInGroups<T extends { id: string }>(
  ids: string[],
  load: (ids: string[]) => Promise<T[]>,
  size = 100,
): Promise<{ found: Record<string, T>; failed: boolean }> {
  const groups: string[][] = [];
  for (let i = 0; i < ids.length; i += size) groups.push(ids.slice(i, i + size));
  let failed = false;
  const answers = await Promise.all(
    groups.map((group) =>
      load(group).catch((err) => {
        console.error("Error loading profiles:", err);
        failed = true;
        return [] as T[];
      }),
    ),
  );
  return { found: Object.fromEntries(answers.flat().map((p) => [p.id, p])), failed };
}

/** Sent by the bottom bar when you tap the tab of the page you are already on. */
export const TAB_TAPPED = "tab-tapped";

const MINUTE = 60000;

/**
 * Calls `load` again when the connection is back, when you come back to the app (at most once a minute)
 * and on the given window events. Returns the clean-up.
 */
export function refreshOn(load: () => void, events: string[] = []): () => void {
  let last = Date.now();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const run = () => {
    last = Date.now();
    load();
  };
  // The database needs a moment to connect again after the browser says it is online.
  const onOnline = () => {
    clearTimeout(timer);
    timer = setTimeout(run, 1000);
  };
  const onVisible = () => {
    if (document.visibilityState === "visible" && Date.now() - last >= MINUTE) run();
  };
  window.addEventListener("online", onOnline);
  document.addEventListener("visibilitychange", onVisible);
  events.forEach((name) => window.addEventListener(name, run));
  return () => {
    clearTimeout(timer);
    window.removeEventListener("online", onOnline);
    document.removeEventListener("visibilitychange", onVisible);
    events.forEach((name) => window.removeEventListener(name, run));
  };
}
