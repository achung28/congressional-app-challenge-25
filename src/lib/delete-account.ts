// Deleting the account when the answer gets lost on the way: the login may be gone although nobody told the page.

/** `lost` stays true after a call that got no clear answer, also for the next tap on the button. */
export async function deleteAccountCall(call: () => Promise<unknown>, state: { lost: boolean }): Promise<void> {
  for (let attempt = 1; ; attempt++) {
    try {
      await call();
      return;
    } catch (err) {
      const { status, code } = (err ?? {}) as { status?: unknown; code?: unknown };
      // After a lost answer, "please sign in again" means that the login is gone: the account is deleted.
      if (state.lost && status === 401 && code === "unauthenticated") return;
      const noAnswer = typeof status !== "number";
      if (noAnswer || (status as number) >= 500) state.lost = true;
      if (!noAnswer || attempt === 2) throw err;
    }
  }
}
