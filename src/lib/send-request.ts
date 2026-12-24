// The steps of sending a friend request, without the database, so a test can run them (tests/send-request.test.mjs).

export type SendRequestResult = "sent" | "already-friends" | "self" | "already-asked";

export type RequestStore = {
  isFriend: () => Promise<boolean>;
  /** Your own list already holds a request to this person. */
  isAsked: () => Promise<boolean>;
  writeBoth: () => Promise<void>;
  writeMine: () => Promise<void>;
  writeTheirs: () => Promise<void>;
};

export const isRefused = (err: unknown) => !!err && typeof err === "object" && "code" in err && err.code === "permission-denied";

export async function runSendRequest(store: RequestStore): Promise<SendRequestResult> {
  if (await store.isFriend()) return "already-friends";
  if (await store.isAsked()) {
    // An older request may have reached only your own list: then this writes the missing half.
    // The rules refuse it when your friend already has the request.
    try {
      await store.writeTheirs();
      return "sent";
    } catch (err) {
      if (isRefused(err)) return "already-asked";
      throw err;
    }
  }
  try {
    await store.writeBoth();
  } catch (err) {
    if (!isRefused(err)) throw err;
    // Refused because this person doesn't exist, or because only your friend has the request.
    // Your own half is refused only in the first case.
    await store.writeMine();
  }
  return "sent";
}

export const ALREADY_ASKED = "You already asked this friend. They still have to accept.";

export function sendErrorText(err: unknown): string {
  return isRefused(err)
    ? "This friend link doesn't match anyone. Ask your friend to send it again."
    : "Couldn't reach the server. Check your connection and try again.";
}
