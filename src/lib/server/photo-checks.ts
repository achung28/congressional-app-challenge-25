// Small checks for /api/upload: is it really a photo, and whose fault is a failed upload?

/** Looks at the first bytes of the file (base64), not at its label: JPG, PNG or WebP. */
export function isPhoto(base64: string): boolean {
  const b = Buffer.from(base64.slice(0, 24), "base64");
  const text = b.toString("latin1");
  return (
    (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) ||
    text.startsWith("\x89PNG\r\n\x1a\n") ||
    (text.startsWith("RIFF") && text.slice(8, 12) === "WEBP")
  );
}

/** True when imgbb is down or busy, or refuses our key, so the daily try is given back. Never for a refused picture. */
export function imgbbAtFault(status: number, error: string): boolean {
  return status >= 500 || status === 429 || status === 401 || status === 403 || (status >= 400 && /\bAPI\b.*\bkey\b/i.test(error));
}
