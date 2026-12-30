import { useState } from "react";
import { EmailAuthProvider, reauthenticateWithCredential, verifyBeforeUpdateEmail } from "firebase/auth";
import { auth } from "@/app/firebaseConfig";
import { Button } from "@/components/ui/button";

function errorText(error: unknown): string {
  switch ((error as { code?: unknown } | null)?.code) {
    case "auth/wrong-password":
    case "auth/invalid-credential":
    case "auth/invalid-login-credentials":
      return "Your password is incorrect.";
    case "auth/invalid-email":
    case "auth/invalid-new-email":
      return "That email address doesn't look right.";
    case "auth/email-already-in-use":
      return "You can't use that email address. Please try another one.";
    case "auth/too-many-requests":
      return "Too many attempts. Please wait a few minutes and try again.";
    case "auth/network-request-failed":
      return "Couldn't reach the server. Check your connection and try again.";
    default:
      console.error("Changing the email failed:", error);
      return "Couldn't change your email. Please try again.";
  }
}

/** Sends a link to the new address. The email only changes when that link is opened, so a typing mistake locks nobody out. */
export default function ChangeEmail() {
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [sentTo, setSentTo] = useState("");

  function close() {
    setOpen(false);
    setEmail("");
    setPassword("");
    setError("");
  }

  async function send(e: React.FormEvent) {
    e.preventDefault();
    const user = auth.currentUser;
    if (!user?.email) return;
    const address = email.trim();
    if (address.toLowerCase() === user.email.toLowerCase()) {
      setError("That is already your email address.");
      return;
    }
    setError("");
    setSending(true);
    try {
      // Firebase needs a recent sign-in for this, so confirm the password first.
      await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, password));
      await verifyBeforeUpdateEmail(user, address);
      close();
      setSentTo(address);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setSending(false);
    }
  }

  if (!open) {
    return (
      <div className="mb-6 space-y-2">
        <Button onClick={() => { setSentTo(""); setOpen(true); }}>Change Email</Button>
        {sentTo && (
          <p role="status" className="text-sm text-green-700 [overflow-wrap:anywhere]">
            Open the link we sent to {sentTo} (look in spam too). Until then your old email stays. Afterwards, sign in again with the new one.
          </p>
        )}
      </div>
    );
  }
  const field = "mt-1 block w-full rounded border bg-white px-2 py-1 text-base";
  return (
    <form onSubmit={send} className="mb-6 max-w-xs space-y-2">
      <label className="block text-sm">
        New email
        <input type="email" autoComplete="email" required maxLength={254} value={email} onChange={(e) => setEmail(e.target.value)} className={field} />
      </label>
      <label className="block text-sm">
        Your password
        <input type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} className={field} />
      </label>
      <div className="flex gap-2">
        <Button type="submit" size="sm" disabled={sending}>{sending ? "Sending..." : "Send the link"}</Button>
        <Button type="button" size="sm" variant="ghost" disabled={sending} onClick={close}>Cancel</Button>
      </div>
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
    </form>
  );
}
