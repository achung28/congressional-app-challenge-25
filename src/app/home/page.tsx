"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import PageProtected from "@/components/authentication";
import TopNavbar from "@/components/top-navbar";
import BottomNavbar from "@/components/bottom-navbar";
import { db } from "@/app/firebaseConfig";
import { doc, getDoc } from "firebase/firestore";
import MainContent from "@/components/main-content";
import ConfirmEmailBox from "@/components/confirm-email-box";
import LoadProblem from "@/components/load-problem";
import { lazyPart, loadSoon } from "@/components/lazy-part";
import { loadProfiles, readList, type Profile } from "@/lib/friend-data";
import { isConnectionError, refreshOn, TAB_TAPPED, withTimeout } from "@/lib/loading";
import { closePanels } from "@/lib/panels";
import { usePanel } from "@/lib/use-panel";

// Only shown after tapping a friend.
const loadFriendInfo = () => import("@/components/friend-info");
const FriendInfo = lazyPart(loadFriendInfo);

/** One friendship. Null when it can't be read (for example half removed), so the other friends still show. */
async function readConnection(connectionId: string) {
  try {
    return await withTimeout(getDoc(doc(db, "connections", connectionId)));
  } catch (err) {
    if (isConnectionError(err)) throw err;
    console.error("Error loading a friendship:", err);
    return null;
  }
}

function FriendsList({ user }: { user: any }) {
  const [friends, setFriends] = useState<any[] | null>(null);
  const [selectedFriend, setSelectedFriend] = useState<{
    friendId: string, connectionId: string, streak?: number, friendUsername: string, friendProfilePicUrl: string
  } | null>(null);

  const [loadFailed, setLoadFailed] = useState(false);
  const friendPanel = useRef<HTMLDivElement>(null);
  usePanel(selectedFriend !== null, () => setSelectedFriend(null), friendPanel);
  useEffect(() => loadSoon(loadFriendInfo), []);

  const latestLoad = useRef(0);
  const known = useRef<Record<string, Profile>>({}); // names already loaded, kept when a later load fails
  const fetchFriends = async () => {
    const load = ++latestLoad.current;
    try {
      const { list, namesMissing } = await loadList();
      if (load !== latestLoad.current) return; // two loads at once: keep the newer list
      setFriends(list);
      setLoadFailed(namesMissing);
    } catch (err) {
      // A list that is already on the screen stays there.
      console.error("Error loading friends:", err);
      if (load === latestLoad.current) setLoadFailed(true);
    }
  };

  const loadList = async () => {
    const friendDocs = await readList(`users/${user.uid}/friends`);
    // Friends' names and avatars come from the server (no emails).
    const ids = friendDocs.map((d) => d.id);
    const { found, failed } = await loadProfiles(ids);
    known.current = { ...known.current, ...found };
    const profiles = known.current;
    const list = await Promise.all(friendDocs.map(async docSnap => {
      const data = docSnap.data();
      const displayName = profiles[data.friendId]?.displayName || "Unknown user";
      const avatar = profiles[data.friendId]?.avatar || "/Portrait_Placeholder.png";

      // A streak only counts until streak_expire; after that it's shown as no streak.
      let streak = undefined;
      const connectionDoc = await readConnection(data.connectionId);
      if (connectionDoc?.exists()) {
        const connectionData = connectionDoc.data();
        const expire = connectionData.streak_expire?.toDate?.();
        if (expire && expire > new Date() && typeof connectionData.streak === "number") {
          streak = connectionData.streak;
        }
      }

      // The meetups load when a friend is opened (friend-info.tsx).
      return {
        id: docSnap.id,
        ...data,
        displayName,
        avatar,
        streak,
      };
    }));
    return { list, namesMissing: failed && ids.some((id) => !profiles[id]) };
  };

  useEffect(() => {
    if (!user) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchFriends();
    // Sent by the Add Friends panel after a request was accepted or declined.
    // Also loads again when you come back to the app, tap Home, or the connection is back.
    return refreshOn(fetchFriends, ["friends-changed", TAB_TAPPED]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  return (
    <div className="w-full">
      {selectedFriend ? (
        <div ref={friendPanel} role="dialog" aria-label={selectedFriend.friendUsername} tabIndex={-1} className="outline-none">
        <FriendInfo
          friendId={selectedFriend.friendId}
          connectionId={selectedFriend.connectionId}
          currentUserId={user.uid}
          streak={selectedFriend.streak}
          friendUsername={selectedFriend.friendUsername}
          friendProfilePicUrl={selectedFriend.friendProfilePicUrl}
          onClose={() => closePanels()}
          onFriendRemoved={fetchFriends}
        />
        </div>
      ) : (
        <>
          <h2 className="text-2xl font-semibold mb-4">Your Friends</h2>
          {loadFailed && (
            <LoadProblem
              text="Couldn't load your friends. Check your connection."
              onRetry={() => { setLoadFailed(false); fetchFriends(); }}
            />
          )}
          <div className="space-y-2">
            {friends === null ? loadFailed ? null : (
              <div className="text-gray-600">
                Loading...
              </div>
            ) : friends.length === 0 ? (
              <div className="text-gray-600">
                No friends yet. Add friends to see them here!
              </div>
            ) : (
              friends.map(friend => (
                <button
                  key={friend.friendId}
                  className="flex items-center gap-4 w-full bg-white rounded shadow p-3 hover:bg-gray-50 transition border cursor-pointer"
                  onClick={() => setSelectedFriend({ friendId: friend.friendId, connectionId: friend.connectionId, streak: friend.streak, friendUsername: friend.displayName, friendProfilePicUrl: friend.avatar })}
                >
                  <Image
                    src={friend.avatar}
                    alt="avatar"
                    width={40}
                    height={40}
                    className="w-10 h-10 rounded-full border object-cover object-center shrink-0"
                  />
                  <span className="text-lg font-medium truncate min-w-0" title={friend.displayName}>{friend.displayName}</span>
                  {friend.streak !== undefined && (
                    <span className="text-sm text-gray-500 shrink-0">Streak: {friend.streak}</span>
                  )}
                </button>
              )))
            }
          </div>
        </>)}
    </div>
  );
}

export default function Home() {
  return (
    <PageProtected>
      {(u) => (
        <>
          <TopNavbar />
          <MainContent>
            <ConfirmEmailBox className="mb-4" />
            <FriendsList user={u} />
          </MainContent>
          <BottomNavbar />
        </>
      )}
    </PageProtected>
  );
}