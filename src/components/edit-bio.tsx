import { useState } from "react";
import { Button } from "@/components/ui/button";
import { apiFetch, ApiError } from "@/lib/api";
import { MAX_BIO } from "@/lib/utils";

/** The short text about yourself on your own profile. */
export default function EditBio({ bio, onSaved }: { bio: string; onSaved: (bio: string) => void }) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSaving(true);
    try {
      const saved = await apiFetch<{ bio: string }>("/api/profile/bio", { bio: text });
      setEditing(false);
      onSaved(saved.bio);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Couldn't save this. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  if (!editing) {
    return (
      <div>
        <b>About me:</b>
        {bio && <p className="[overflow-wrap:anywhere]">{bio}</p>}
        <Button
          size="sm"
          variant="outline"
          className="mt-1 block cursor-pointer"
          onClick={() => { setText(bio); setError(""); setEditing(true); }}
        >
          {bio ? "Edit" : "Add a short text about you"}
        </Button>
      </div>
    );
  }
  return (
    <form onSubmit={save} className="space-y-2">
      <label className="block">
        <b>About me</b>
        <textarea
          autoFocus
          rows={3}
          value={text}
          maxLength={MAX_BIO}
          onChange={(e) => setText(e.target.value)}
          className="mt-1 block w-full rounded border bg-white px-2 py-1 text-base"
        />
      </label>
      <p className="text-xs text-gray-600">{text.length}/{MAX_BIO}. Your friends can see this. Don&apos;t put your address or phone number here.</p>
      <div className="flex gap-2">
        <Button type="submit" size="sm" disabled={saving}>{saving ? "Saving..." : "Save"}</Button>
        <Button type="button" size="sm" variant="ghost" disabled={saving} onClick={() => setEditing(false)}>Cancel</Button>
      </div>
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
    </form>
  );
}
