import { useState } from "react";
import { updateProfile } from "firebase/auth";
import { Pencil } from "lucide-react";
import { auth } from "@/app/firebaseConfig";
import { Button } from "@/components/ui/button";
import { apiFetch, ApiError } from "@/lib/api";
import { cleanDisplayName, MAX_DISPLAY_NAME } from "@/lib/utils";

/** Your display name with a pencil to change it. Used in Profile and in Settings. */
export default function EditName({ name, onSaved }: { name: string; onSaved: (name: string) => void }) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = cleanDisplayName(text);
    if (!cleaned) {
      setError("Please enter a display name.");
      return;
    }
    setError("");
    setSaving(true);
    try {
      await apiFetch("/api/profile", { displayName: cleaned });
      if (auth.currentUser) await updateProfile(auth.currentUser, { displayName: cleaned }).catch(() => {});
      setEditing(false);
      onSaved(cleaned);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Couldn't change your name. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  if (!editing) {
    return (
      <div className="flex items-center gap-2">
        <b className="shrink-0">Display Name:</b>
        <span className="min-w-0 truncate" title={name}>{name}</span>
        <button
          type="button"
          aria-label="Edit display name"
          className="shrink-0 cursor-pointer p-2 text-gray-500 hover:text-gray-700"
          onClick={() => { setText(name); setError(""); setEditing(true); }}
        >
          <Pencil className="h-4 w-4" />
        </button>
      </div>
    );
  }
  return (
    <form onSubmit={save} className="space-y-1">
      <div className="flex flex-wrap items-center gap-2">
        <b>Display Name:</b>
        <input
          type="text"
          autoFocus
          value={text}
          maxLength={MAX_DISPLAY_NAME}
          aria-label="New display name"
          onChange={(e) => setText(e.target.value)}
          className="min-w-40 flex-1 rounded border bg-white px-2 py-1 text-base"
        />
        <Button type="submit" size="sm" disabled={saving}>{saving ? "Saving..." : "Save"}</Button>
        <Button type="button" size="sm" variant="ghost" disabled={saving} onClick={() => setEditing(false)}>Cancel</Button>
      </div>
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
    </form>
  );
}
