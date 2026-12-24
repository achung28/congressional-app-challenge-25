"use client";

import { useEffect, useState } from "react";
import { onIdTokenChanged, sendEmailVerification } from "firebase/auth";
import { auth } from "@/app/firebaseConfig";
import { cn } from "@/lib/utils";

/** The yellow box for someone who hasn't confirmed their email address yet. Shows nothing for everybody else. */
export default function ConfirmEmailBox({ className, inSettings }: { className?: string; inSettings?: boolean }) {
  const [email, setEmail] = useState(""); // the address that still has to be confirmed
  const [message, setMessage] = useState("");

  useEffect(() => {
    let checked = false; // no box before the first check, the address may have been confirmed elsewhere
    const show = () => {
      const user = auth.currentUser;
      setEmail(checked && user && !user.emailVerified ? user.email || "" : "");
    };
    // The link is opened in another app or tab, so ask the server again when this page comes back into view.
    const check = async () => {
      if (document.visibilityState !== "visible") return;
      await auth.authStateReady();
      const user = auth.currentUser;
      if (user && !user.emailVerified) await user.reload().catch(() => {});
      checked = true;
      show();
    };
    // Also called after a reload() somewhere else, for example after a scan.
    const unsubscribe = onIdTokenChanged(auth, show);
    check();
    document.addEventListener("visibilitychange", check);
    return () => {
      unsubscribe();
      document.removeEventListener("visibilitychange", check);
    };
  }, []);

  async function resendVerification() {
    if (!auth.currentUser) return;
    try {
      await sendEmailVerification(auth.currentUser);
      setMessage("Confirmation email sent. Check your inbox and spam folder.");
    } catch {
      setMessage("Couldn't send the email right now. Please try again in a few minutes.");
    }
  }

  if (!email) return null;
  return (
    <div className={cn("rounded border border-yellow-300 bg-yellow-50 p-2 text-sm text-black [overflow-wrap:anywhere]", className)}>
      Your email isn&apos;t confirmed yet. Open the link we emailed to {email} before your first meetup.{" "}
      <button type="button" className="underline cursor-pointer" onClick={resendVerification}>
        Send the link again
      </button>
      {message && <p role="status" className="mt-1">{message}</p>}
      <p className="mt-1">
        Wrong address? Delete this account {inSettings ? "" : "in Settings "}and sign up again.
      </p>
    </div>
  );
}
