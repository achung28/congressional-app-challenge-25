// Image hosts the app can show (keep in step with next.config.ts and firestore.rules).
const ALLOWED = /^https:\/\/(i\.ibb\.co|ui-avatars\.com)\//;
const PLACEHOLDER = "/Portrait_Placeholder.png";

/** Older profiles may hold an avatar from any site; show the placeholder for those instead of a broken image. */
export function safeAvatar(url: unknown): string {
  return typeof url === "string" && url.length <= 500 && ALLOWED.test(url) ? url : PLACEHOLDER;
}
