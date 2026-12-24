// Plain logic for saving a new profile, without imports, so a test can load it.

export type SaveResult = { ok: true } | { ok: false; refused: boolean; error: unknown };

/** Only 400 and 409 say for certain that nothing was saved (name not allowed, name taken).
 *  After anything else, also a time-out at the host, the profile may have been saved. */
export function clearlyRefused(error: unknown): boolean {
  const status = (error as { status?: unknown } | null)?.status;
  return status === 400 || status === 409;
}

/** For "this login has no profile": another tab may be saving it right now, so look a second time before believing it. */
export async function stillMissing(look: () => Promise<boolean>, pauseMs = 3000): Promise<boolean> {
  if (!(await look())) return false;
  await new Promise((resolve) => setTimeout(resolve, pauseMs));
  return look();
}

/** Saves the new profile, and repeats it once when it isn't clear what happened. */
export async function saveNewProfile(send: () => Promise<unknown>): Promise<SaveResult> {
  let error: unknown;
  for (let i = 0; i < 2; i++) {
    try {
      await send();
      return { ok: true };
    } catch (e) {
      error = e;
      if (clearlyRefused(e)) return { ok: false, refused: true, error };
    }
  }
  return { ok: false, refused: false, error };
}
