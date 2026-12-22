"use client";

import { useState, useEffect, useCallback } from "react";
import { onAuthStateChanged } from "firebase/auth";
import {
  collection,
  getDocs,
  setDoc,
  doc,
  deleteDoc,
  getDoc,
} from "firebase/firestore";
import { apiFetch, ApiError } from "@/lib/api";
import { sendFriendRequest as sendRequest } from "@/lib/friend-requests";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { auth, db } from "@/app/firebaseConfig";
import MainContent from "@/components/main-content";

export default function AddFriendComponent() {
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [results, setResults] = useState<any[]>([]);
  const [incomingRequests, setIncomingRequests] = useState<any[]>([]);
  const [sentRequests, setSentRequests] = useState<any[]>([]);
  const [hasSearched, setHasSearched] = useState(false);
  const [shareNote, setShareNote] = useState("");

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
    const [inSnapshot, outSnapshot] = await Promise.all([
      getDocs(collection(db, `users/${uid}/inFriendRequests`)),
      getDocs(collection(db, `users/${uid}/outFriendRequests`)),
    ]);
    const ids = [...inSnapshot.docs, ...outSnapshot.docs].map((d) => d.id);
    let profiles: Record<string, any> = {};
    if (ids.length) {
      try {
        const res = await apiFetch<{ profiles: any[] }>("/api/users/profiles", { ids });
        profiles = Object.fromEntries(res.profiles.map((p) => [p.id, p]));
      } catch (err) {
        console.error("Error loading profiles:", err);
      }
    }
    const withProfile = (id: string) => ({ id, displayName: "Unknown user", ...profiles[id] });
    setIncomingRequests(inSnapshot.docs.map((d) => withProfile(d.id)));
    setSentRequests(outSnapshot.docs.map((d) => withProfile(d.id)));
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
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchRequests(currentUserId);
  }, [currentUserId, fetchRequests]);

  const handleSearch = async () => {
    if (!search) return;
    setHasSearched(true);
    try {
      const res = await apiFetch<{ results: any[] }>("/api/users/search", { email: search });
      setResults(res.results);
    } catch (err) {
      setResults([]);
      alert(err instanceof ApiError ? err.message : "Search failed. Please try again.");
    }
  };

  const sendFriendRequest = async (targetUserId: string) => {
    if (!currentUserId) return;

    try {
      const result = await sendRequest(currentUserId, targetUserId);
      if (result === "already-friends") {
        alert("You are already friends with this user.");
        return;
      }
      setSearch("");
      setResults([]);
      await fetchRequests(currentUserId);
    } catch (err) {
      console.error("Error sending request:", err);
      alert("Failed to send friend request");
    }
  };

  const acceptFriendRequest = async (fromUserId: string) => {
    if (!currentUserId) return;
    try {
      // The server checks the request is real, then creates the friendship for both of you.
      await apiFetch("/api/friends/accept", { fromUserId });
      window.dispatchEvent(new Event("friends-changed")); // Home and the red dot load again
      await fetchRequests(currentUserId);
    } catch (err) {
      console.error("Error accepting request:", err);
      alert("Failed to accept friend request");
    }
  };

  const declineFriendRequest = async (fromUserId: string) => {
    if (!currentUserId) return;
    try {
      await deleteDoc(doc(db, `users/${currentUserId}/inFriendRequests`, fromUserId));
      await deleteDoc(doc(db, `users/${fromUserId}/outFriendRequests`, currentUserId));
      window.dispatchEvent(new Event("friends-changed"));
      await fetchRequests(currentUserId);
    } catch (err) {
      console.error("Error declining request:", err);
      alert("Failed to decline friend request");
    }
  };

  const cancelSentRequest = async (toUserId: string) => {
    if (!currentUserId) return;
    try {
      await deleteDoc(doc(db, `users/${currentUserId}/outFriendRequests`, toUserId));
      await deleteDoc(doc(db, `users/${toUserId}/inFriendRequests`, currentUserId));
      await fetchRequests(currentUserId);
    } catch (err) {
      console.error("Error canceling request:", err);
      alert("Failed to cancel friend request");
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
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              handleSearch();
            }
          }}
        />
        <Button onClick={handleSearch} className="cursor-pointer">Search</Button>
      </div>


      <div className="space-y-2 mb-8">
        {hasSearched && results.length === 0 ? (
          <div className="text-gray-500">No users found.</div>
        ) : (
          results.map((user) => (
            <div
              key={user.id}
              className="flex items-center justify-between border p-2 rounded"
            >
              <span className="min-w-0 truncate mr-2" title={user.displayName}>{user.displayName}</span>
              <Button
                onClick={() => sendFriendRequest(user.id)}
                className="text-sm cursor-pointer"
              >
                Add
              </Button>
            </div>
          ))
        )}
      </div>

      <div className="mb-8">
        <h3 className="text-xl font-semibold mb-2">Incoming Friend Requests</h3>
        {incomingRequests.length === 0 && <div className="text-gray-500">No incoming requests.</div>}
        {incomingRequests.map((user) => (
          <div key={user.id} className="flex items-center justify-between border p-2 rounded mb-2">
            <span className="min-w-0 mr-2">
              <span className="block truncate font-medium" title={user.displayName}>{user.displayName}</span>
              {user.email && <span className="block truncate text-xs text-gray-500" title={user.email}>{user.email}</span>}
            </span>
            <div className="flex gap-2">
              <Button onClick={() => acceptFriendRequest(user.id)} className="text-sm cursor-pointer">Accept</Button>
              <Button onClick={() => declineFriendRequest(user.id)} className="text-sm cursor-pointer" variant="outline">Decline</Button>
            </div>
          </div>
        ))}
      </div>

      <div>
        <h3 className="text-xl font-semibold mb-2">Sent Friend Requests</h3>
        {sentRequests.length === 0 && <div className="text-gray-500">No sent requests.</div>}
        {sentRequests.map((user) => (
          <div key={user.id} className="flex items-center justify-between border p-2 rounded mb-2">
            <span className="min-w-0 truncate mr-2" title={user.displayName}>{user.displayName}</span>
            <Button onClick={() => cancelSentRequest(user.id)} className="text-sm cursor-pointer" variant="outline">Cancel</Button>
          </div>
        ))}
      </div>
    </MainContent>
  );
}
