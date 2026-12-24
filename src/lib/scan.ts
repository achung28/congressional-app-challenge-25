// Plain logic of the Scan page and the selfie box, without imports so the tests can load it.

export const CAPTION_MAX = 300; // firestore.rules refuses longer captions

export type CameraStatus = 'granted' | 'denied' | 'prompt' | 'unknown' | 'none' | 'unsupported';

/** What a failed camera check means: refused, no camera, no camera support, or allowed but busy. */
export function cameraStatusFor(errorName: string | undefined, hasMediaDevices: boolean): CameraStatus {
  if (!hasMediaDevices) return 'unsupported'; // for example inside another app's browser
  switch (errorName) {
    case 'NotAllowedError':
    case 'PermissionDeniedError':
    case 'SecurityError':
      return 'denied';
    case 'NotFoundError':
    case 'DevicesNotFoundError':
    case 'OverconstrainedError':
      return 'none';
    case 'NotSupportedError':
      return 'unsupported';
    default:
      return 'granted'; // allowed, but in use by another app (NotReadableError, AbortError): the scanner says so
  }
}

/** Rejects when the promise takes longer than ms. The work itself goes on, so it has to be safe to repeat. */
export function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  const limit = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error('No answer in time')), ms);
  });
  return Promise.race([promise, limit]).finally(() => clearTimeout(timer));
}

/** True when it isn't clear what the server did: no answer at all, or 502 to 504 from the host in front of it. */
export function isLostAnswer(err: unknown): boolean {
  const status = (err as { status?: unknown } | null)?.status;
  return typeof status !== 'number' || (status >= 502 && status <= 504);
}

/** Sends once more after a lost answer (the server gives a repeat the first result), all within limitMs. */
export function sendWithRepeat<T>(send: () => Promise<T>, limitMs: number, pauseMs = 1000): Promise<T> {
  let over = false;
  const run = async () => {
    try {
      return await send();
    } catch (err) {
      if (!isLostAnswer(err)) throw err;
      await new Promise((resolve) => setTimeout(resolve, pauseMs));
      if (over) throw err;
      return await send();
    }
  };
  return withTimeout(run(), limitMs).finally(() => { over = true; });
}

/** The line under "Meetup confirmed!" for a streak of 1. */
export function firstStreakText(streakIncreased?: boolean, endedStreak?: number): string {
  if (endedStreak && endedStreak > 1) return `Your streak of ${endedStreak} ended. New streak: 1. Meet again tomorrow to grow it.`;
  if (streakIncreased) return 'New streak: 1. Meet again tomorrow to grow it.';
  return 'Meet again tomorrow to start a streak.';
}

/** A meetup takes one selfie, for good: free = none yet, saved = this one is in (its answer got lost), taken = another one is. */
export function selfieState(savedUrl: unknown, url: string): 'free' | 'saved' | 'taken' {
  if (!savedUrl) return 'free';
  return savedUrl === url ? 'saved' : 'taken';
}

/** Cuts a caption to what the database takes, without leaving half an emoji at the end. */
export function clipCaption(text: string): string {
  return text.length <= CAPTION_MAX ? text : text.slice(0, CAPTION_MAX).replace(/[\uD800-\uDBFF]$/, '');
}
