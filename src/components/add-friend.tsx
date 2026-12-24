"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { onAuthStateChanged } from "firebase/auth";
import {
  doc,
  writeBatch,
} from "firebase/firestore";
import { apiFetch, ApiError } from "@/lib/api";
import { sendFriendRequest as sendRequest } from "@/lib/friend-requests";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { auth, db } from "@/app/firebaseConfig";
import MainContent from "@/components/main-content";
import LoadProblem from "@/components/load-problem";
import { ALREADY_ASKED, isRefused, sendErrorText } from "@/lib/send-request";
import { loadProfiles, readList, type Profile } from "@/lib/friend-data";
import { refreshOn, withTimeout, writeErrorText } from "@/lib/loading";

export default function AddFriendComponent() {
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [results, setResults] = useState<any[]>([]);
  const [incomingRequests, setIncomingRequests] = useState<any[] | null>(null);
  const [sentRequests, setSentRequests] = useState<any[] | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const latestLoad = useRef(0);
  const known = useRef<Record<string, Profile>>({}); // names already loaded, kept when a later load fails
  const [hasSearched, setHasSearched] = useState(false);
  const [searching, setSearching] = useState(false);
  const [addingId, setAddingId] = useState<string | null>(null);
  const [searchNote, setSearchNote] = useState("");
  const [shareNote, setShareNote] = useState("");
  const [busyIds, setBusyIds] = useState<string[]>([]); // people whose request is being accepted or declined

  // Opens the phone's share sheet; where there is none (e.g. Firefox on a computer), copies the link instead.
  const shareFriendLink = async () => {
    if (!currentUserId) return;
    const url = `${window.location.origin}/friend?id=${currentUserId}`;
    setShareNote("");
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title: "Add Friend", url });
        return;
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return; // closed the share sheet
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setShareNote("Link copied. Paste it to your friend.");
    } catch {
      setShareNote(`Copy this link and send it to your friend: ${url}`);
    }
  };

  // Fetch requests logic as a callback so it can be reused.
  // Names and avatars come from the server, which only shares them for people linked to you.
  const fetchRequests = useCallback(async (uid: string) => {
    const load = ++latestLoad.current;
    try {
      const [incoming, sent] = await Promise.all([
        readList(`users/${uid}/inFriendRequests`),
        readList(`users/${uid}/outFriendRequests`),
      ]);
      const ids = [...incoming, ...sent].map((d) => d.id);
      const { found, failed } = await loadProfiles(ids);
      if (load !== latestLoad.current) return; // two loads at once: keep the newer lists
      known.current = { ...known.current, ...found };
      const withProfile = (id: string) => known.current[id] ?? { id, displayName: "Unknown user" };
      setIncomingRequests(incoming.map((d) => withProfile(d.id)));
      setSentRequests(sent.map((d) => withProfile(d.id)));
      setLoadFailed(failed && ids.some((id) => !known.current[id]));
    } catch (err) {
      // Lists that are already on the screen stay there.
      console.error("Error loading requests:", err);
      if (load === latestLoad.current) setLoadFailed(true);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (user) setCurrentUserId(user.uid);
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (!currentUserId) return;
    // fetchRequests is async: it sets state only after loading, not during the effect.
    fetchRequests(currentUserId);
    return refreshOn(() => fetchRequests(currentUserId));
  }, [currentUserId, fetchRequests]);

  const handleSearch = async () => {
    if (!search || searching) return;
    setHasSearched(false);
    setResults([]);
    setSearchNote("");
    if (search.trim().toLowerCase() === auth.currentUser?.email?.toLowerCase()) {
      setSearchNote("This is your own email address.");
      return;
    }
    setSearching(true);
    try {
      const res = await apiFetch<{ results: any[] }>("/api/users/search", { email: search });
      setResults(res.results);
      setHasSearched(true);
    } catch (err) {
      alert(err instanceof ApiError ? err.message : "Search failed. Please try again.");
    } finally {
      setSearching(false);
    }
  };

  const sendFriendRequest = async (targetUserId: string) => {
    if (!currentUserId || addingId) return;

    setAddingId(targetUserId);
    try {
      const result = await sendRequest(currentUserId, targetUserId);
      if (result === "already-friends") {
        alert("You are already friends with this user.");
        return;
      }
      setSearch("");
      setResults([]);
      setHasSearched(false);
      if (result === "sent") setSearchNote("Friend request sent.");
      else if (result === "already-asked") setSearchNote(ALREADY_ASKED);
      fetchRequests(currentUserId);
    } catch (err) {
      console.error("Error sending request:", err);
      alert(isRefused(err) ? "Failed to send friend request" : sendErrorText(err));
    } finally {
      setAddingId(null);
    }
  };

  const acceptFriendRequest = async (fromUserId: string) => {
    if (!currentUserId) return;
    setBusyIds((ids) => [...ids, fromUserId]);
    let answered = true;
    try {
      // The server checks the request is real, then creates the friendship for both of you.
      await apiFetch("/api/friends/accept", { fromUserId });
    } catch (err) {
      console.error("Error accepting request:", err);
      alert(err instanceof ApiError ? err.message : "Failed to accept friend request");
      answered = err instanceof ApiError;
    }
    if (answered) {
      // Also after a "no" from the server: the other person may have been faster, then the entry on the screen is old.
      window.dispatchEvent(new Event("friends-changed")); // Home and the red dot load again
      await fetchRequests(currentUserId).catch((err) => console.error("Error loading requests:", err));
    }
    setBusyIds((ids) => ids.filter((id) => id !== fromUserId));
  };

  const declineFriendRequest = async (fromUserId: string) => {
    if (!currentUserId) return;
    setBusyIds((ids) => [...ids, fromUserId]);
    try {
      await withTimeout(writeBatch(db)
        .delete(doc(db, `users/${currentUserId}/inFriendRequests`, fromUserId))
        .delete(doc(db, `users/${fromUserId}/outFriendRequests`, currentUserId))
        .commit());
      window.dispatchEvent(new Event("friends-changed"));
      await fetchRequests(currentUserId);
    } catch (err) {
      console.error("Error declining request:", err);
      alert(writeErrorText(err, "Failed to decline friend request"));
    } finally {
      setBusyIds((ids) => ids.filter((id) => id !== fromUserId));
    }
  };

  const cancelSentRequest = async (toUserId: string) => {
    if (!currentUserId) return;
    try {
      await withTimeout(writeBatch(db)
        .delete(doc(db, `users/${currentUserId}/outFriendRequests`, toUserId))
        .delete(doc(db, `users/${toUserId}/inFriendRequests`, currentUserId))
        .commit());
      await fetchRequests(currentUserId);
    } catch (err) {
      console.error("Error canceling request:", err);
      alert(writeErrorText(err, "Failed to cancel friend request"));
    }
  };

  return (
    <MainContent>
      <h2 className="text-2xl font-bold mb-4">Add a Friend</h2>
      <Button onClick={shareFriendLink} disabled={!currentUserId}>Send friend link</Button>
      {shareNote && <p role="status" className="mt-2 text-sm text-green-700 break-all">{shareNote}</p>}
      <br />
      <br />
      <div className="flex gap-2 mb-4">
        <Input
          type="email"
          placeholder="Enter email"
          aria-label="Your friend's email"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              handleSearch();
            }
          }}
        />
        <Button onClick={handleSearch} disabled={searching} className="cursor-pointer">Search</Button>
      </div>


      <div className="space-y-2 mb-8">
        <p role="status" className={searchNote || searching ? "text-gray-700" : "sr-only"}>{searching ? "Searching..." : searchNote}</p>
        {hasSearched && results.length === 0 ? (
          <div className="text-gray-600">No users found.</div>
        ) : (
          results.map((user) => (
            <div
              key={user.id}
              className="flex flex-wrap items-center justify-between gap-2 border p-2 rounded"
            >
              <span className="min-w-0 flex-1 basis-32 truncate" title={user.displayName}>{user.displayName}</span>
              <Button
                onClick={() => sendFriendRequest(user.id)}
                disabled={addingId !== null}
                className="text-sm cursor-pointer"
              >
                {addingId === user.id ? "Adding..." : "Add"}
              </Button>
            </div>
          ))
        )}
      </div>

      {loadFailed && (
        <LoadProblem
          text="Couldn't load your friend requests. Check your connection."
          onRetry={() => { setLoadFailed(false); if (currentUserId) fetchRequests(currentUserId); }}
        />
      )}

      <div className="mb-8">
        <h3 className="text-xl font-semibold mb-2">Incoming Friend Requests</h3>
        {incomingRequests === null && !loadFailed && <div className="text-gray-600">Loading...</div>}
        {incomingRequests?.length === 0 && <div className="text-gray-600">No incoming requests.</div>}
        {incomingRequests?.map((user) => (
          <div key={user.id} className="flex flex-wrap items-center justify-between gap-2 border p-2 rounded mb-2">
            <span className="min-w-0 flex-1 basis-32">
              <span className="block truncate font-medium" title={user.displayName}>{user.displayName}</span>
              {user.email && <span className="block truncate text-xs text-gray-600" title={user.email}>{user.email}</span>}
              {user.email && user.emailVerified === false && <span className="block text-xs text-red-700">address not confirmed</span>}
            </span>
            <div className="flex flex-wrap gap-2">
              <Button onClick={() => acceptFriendRequest(user.id)} disabled={busyIds.includes(user.id)} className="text-sm cursor-pointer">Accept</Button>
              <Button onClick={() => declineFriendRequest(user.id)} disabled={busyIds.includes(user.id)} className="text-sm cursor-pointer" variant="outline">Decline</Button>
            </div>
          </div>
        ))}
      </div>

      <div>
        <h3 className="text-xl font-semibold mb-2">Sent Friend Requests</h3>
        {sentRequests === null && !loadFailed && <div className="text-gray-600">Loading...</div>}
        {sentRequests?.length === 0 && <div className="text-gray-600">No sent requests.</div>}
        {sentRequests?.map((user) => (
          <div key={user.id} className="flex flex-wrap items-center justify-between gap-2 border p-2 rounded mb-2">
            <span className="min-w-0 flex-1 basis-32 truncate" title={user.displayName}>{user.displayName}</span>
            <Button onClick={() => cancelSentRequest(user.id)} className="text-sm cursor-pointer" variant="outline">Cancel</Button>
          </div>
        ))}
      </div>
    </MainContent>
  );
}
