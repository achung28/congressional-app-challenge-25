import { useEffect, useRef, useState } from "react";
import { auth } from "@/app/firebaseConfig";
import {
  onAuthStateChanged,
  signOut,
  updateProfile,
  EmailAuthProvider,
  reauthenticateWithCredential,
  updatePassword,
} from "firebase/auth";
import { apiFetch, ApiError } from "@/lib/api";
import { deleteAccountCall } from "@/lib/delete-account";
import { OLD_PHOTOS_NOTE } from "@/lib/features";
import MainContent from "@/components/main-content";
import ConfirmEmailBox from "@/components/confirm-email-box";
import { Button } from "./ui/button";
import { cleanDisplayName, MAX_DISPLAY_NAME } from "@/lib/utils";
import Link from "next/link";


export default function SettingsComponent() {
  const [user, setUser] = useState<any>(null);
  const [editingDisplayName, setEditingDisplayName] = useState(false);
  const [newDisplayName, setNewDisplayName] = useState("");
  const [deleting, setDeleting] = useState(false);
  const deleteState = useRef({ lost: false });
  const [changingPassword, setChangingPassword] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [passwordMessage, setPasswordMessage] = useState<{ ok: boolean; text: string } | null>(null);

  function closePasswordForm() {
    setChangingPassword(false);
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
  }

  async function changePassword(e: React.FormEvent) {
    e.preventDefault();
    setPasswordMessage(null);
    const current = auth.currentUser;
    if (!current || !current.email) return;
    if (newPassword.length < 6) {
      setPasswordMessage({ ok: false, text: "New password must be at least 6 characters." });
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordMessage({ ok: false, text: "New passwords don't match." });
      return;
    }
    if (newPassword === currentPassword) {
      setPasswordMessage({ ok: false, text: "New password must be different from the current one." });
      return;
    }
    setPasswordSaving(true);
    try {
      // Firebase needs a recent sign-in before a password change, so confirm the current password first.
      const credential = EmailAuthProvider.credential(current.email, currentPassword);
      await reauthenticateWithCredential(current, credential);
      await updatePassword(current, newPassword);
      // A new password signs out every older sign-in, so sign in once more or the server refuses this phone.
      await reauthenticateWithCredential(current, EmailAuthProvider.credential(current.email, newPassword)).catch(() => {});
      closePasswordForm();
      setPasswordMessage({ ok: true, text: "Password changed." });
    } catch (error) {
      const code = (error && typeof error === "object" && "code" in error) ? (error as any).code : "";
      const text =
        code === "auth/wrong-password" || code === "auth/invalid-credential" || code === "auth/invalid-login-credentials"
          ? "Current password is incorrect."
          : code === "auth/weak-password"
          ? "New password is too weak."
          : code === "auth/too-many-requests"
          ? "Too many attempts. Please wait a few minutes and try again."
          : "Couldn't change your password. Please try again.";
      setPasswordMessage({ ok: false, text });
    } finally {
      setPasswordSaving(false);
    }
  }

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setNewDisplayName(u?.displayName || "");
    });
    return unsubscribe;
  }, []);

  async function deleteAccount(uid: string) {
    if (!uid) return;
    if (!confirm("Are you sure you want to delete your account? This action cannot be undone. " + OLD_PHOTOS_NOTE)) return;
    setDeleting(true);
    try {
      // The server deletes everything tied to the account: friendships, requests, meetups (with their
      // locations and selfies), the profile and the login itself.
      await deleteAccountCall(() => apiFetch("/api/account/delete", {}), deleteState.current);
      alert("Your account and your UnReel data have been permanently deleted. " + OLD_PHOTOS_NOTE);
      await signOut(auth);
    } catch (error) {
      if (error instanceof ApiError && error.code === "requires-recent-login") {
        alert("For security, please sign in again to delete your account.");
        await signOut(auth);
        return;
      }
      console.error("Error deleting account:", error);
      alert("There was an error deleting your account. Please try again later.");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <MainContent>
      <h1 className="text-xl font-bold mb-4">Settings</h1>
      {user ? (
        <div className="space-y-2">
          <div><b>Email:</b> {user.email}</div>
          <ConfirmEmailBox inSettings />
          <div className={`flex items-center gap-2${editingDisplayName ? " flex-wrap" : ""}`}>
            <b>Display Name:</b>
            {editingDisplayName ? (
              <>
                <input
                  type="text"
                  value={newDisplayName}
                  maxLength={MAX_DISPLAY_NAME}
                  aria-label="New display name"
                  onChange={(e) => setNewDisplayName(e.target.value)}
                  className="flex-1 min-w-40 border rounded px-1 py-0.5 text-sm"
                />
                <Button
                  size="sm"
                  onClick={async () => {
                    const name = cleanDisplayName(newDisplayName);
                    if (!name) {
                      alert("Please enter a display name.");
                      return;
                    }
                    if (user) {
                      try {
                        await apiFetch("/api/profile", { displayName: name });
                      } catch (err) {
                        alert(err instanceof ApiError ? err.message : "Couldn't change your name. Please try again.");
                        return;
                      }
                      await updateProfile(auth.currentUser!, { displayName: name }).catch(() => {});
                      setUser({ ...user, displayName: name });
                      setNewDisplayName(name);
                      setEditingDisplayName(false);
                    }
                  }}
                >
                  Save
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setEditingDisplayName(false);
                    setNewDisplayName(user.displayName || "");
                  }}
                >
                  Cancel
                </Button>
              </>
            ) : (
              <>
                <span className="min-w-0 truncate" title={user.displayName}>{user.displayName}</span>
                <button
                  type="button"
                  aria-label="Edit display name"
                  className="ml-1"
                  onClick={() => setEditingDisplayName(true)}
                >
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    className="h-4 w-4 text-gray-500 hover:text-gray-700"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M15.232 5.232l3.536 3.536M9 13l6.586-6.586a2 2 0 112.828 2.828L11.828 15.828A2 2 0 019 17H7v-2a2 2 0 01.586-1.414z"
                    />
                  </svg>
                </button>
              </>
            )}
          </div>
          <br />
          <Button onClick={() => window.location.replace("/tutorial")}>Go to tutorial</Button>
          <br />
          {changingPassword ? (
            <form onSubmit={changePassword} className="space-y-2 max-w-xs">
              <label className="block text-sm">
                Current password
                <input
                  type="password"
                  autoComplete="current-password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="mt-1 block w-full border rounded px-1 py-0.5 text-sm"
                />
              </label>
              <label className="block text-sm">
                New password
                <input
                  type="password"
                  autoComplete="new-password"
                  required
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="mt-1 block w-full border rounded px-1 py-0.5 text-sm"
                />
              </label>
              <label className="block text-sm">
                Confirm new password
                <input
                  type="password"
                  autoComplete="new-password"
                  required
                  minLength={6}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="mt-1 block w-full border rounded px-1 py-0.5 text-sm"
                />
              </label>
              <div className="flex space-x-2">
                <Button type="submit" size="sm" disabled={passwordSaving}>
                  {passwordSaving ? "Saving..." : "Save password"}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    closePasswordForm();
                    setPasswordMessage(null);
                  }}
                >
                  Cancel
                </Button>
              </div>
            </form>
          ) : (
            <Button
              onClick={() => {
                setPasswordMessage(null);
                setChangingPassword(true);
              }}
            >
              Change Password
            </Button>
          )}
          {passwordMessage && (
            <p role="status" className={`text-sm ${passwordMessage.ok ? "text-green-600" : "text-red-600"}`}>
              {passwordMessage.text}
            </p>
          )}
          <br />
          <Button onClick={() => signOut(auth)} className="text-sm cursor-pointer">Sign Out</Button>
          <br />
          <Button onClick={() => deleteAccount(user.uid)} disabled={deleting}>
            {deleting ? "Deleting..." : "Delete Account"}
          </Button>
        </div>
      ) : (
        <div>Loading settings...</div>
      )}
    </MainContent>
  );
}
