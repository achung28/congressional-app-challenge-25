"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import PageProtected from "@/components/authentication";
import TopNavbar from "@/components/top-navbar";
import BottomNavbar from "@/components/bottom-navbar";
import { db } from "@/app/firebaseConfig";
import { collection, getDocs, doc, getDoc } from "firebase/firestore";
import { apiFetch } from "@/lib/api";
import MainContent from "@/components/main-content";
import dynamic from "next/dynamic";

// Only shown after tapping a friend.
const FriendInfo = dynamic(() => import("@/components/friend-info"), {
  loading: () => <p className="text-gray-500">Loading...</p>,
});

function FriendsList({ user }: { user: any }) {
  const [friends, setFriends] = useState<any[] | null>(null);
  const [selectedFriend, setSelectedFriend] = useState<{
    meetups: any[]; friendId: string, connectionId: string, streak?: number, friendUsername: string, friendProfilePicUrl: string
  } | null>(null);

  const latestLoad = useRef(0);
  const fetchFriends = async () => {
    const load = ++latestLoad.current;
    const friendsCol = collection(db, `users/${user.uid}/friends`);
    const snapshot = await getDocs(friendsCol);
    // Friends' names and avatars come from the server (no emails).
    let profiles: Record<string, { displayName: string; avatar: string }> = {};
    if (snapshot.size) {
      try {
        const res = await apiFetch<{ profiles: any[] }>("/api/users/profiles", { ids: snapshot.docs.map((d) => d.id) });
        profiles = Object.fromEntries(res.profiles.map((p) => [p.id, p]));
      } catch (err) {
        console.error("Error loading friend profiles:", err);
      }
    }
    const friendsList = await Promise.all(snapshot.docs.map(async docSnap => {
      const data = docSnap.data();
      const displayName = profiles[data.friendId]?.displayName || "Unknown user";
      const avatar = profiles[data.friendId]?.avatar || "/Portrait_Placeholder.png";

      // A streak only counts until streak_expire; after that it's shown as no streak.
      let streak = undefined;
      const connectionDoc = await getDoc(doc(db, "connections", data.connectionId));
      if (connectionDoc.exists()) {
        const connectionData = connectionDoc.data();
        const expire = connectionData.streak_expire?.toDate?.();
        if (expire && expire > new Date() && typeof connectionData.streak === "number") {
          streak = connectionData.streak;
        }
      }

      let meetups = [];
      const meetupsSnapshot = await getDocs(collection(db, "connections", data.connectionId, "meetups"));

      meetups = meetupsSnapshot.docs
        .map(doc => {
          const data = doc.data();
          return {
            id: doc.id,
            selfie_url: data.selfie_url,
            caption: data.caption,
            timestamp: data.timestamp ? data.timestamp.toMillis ? data.timestamp.toMillis() : data.timestamp : 0,
          };
        })
        .sort((a, b) => b.timestamp - a.timestamp);


      return {
        id: docSnap.id,
        ...data,
        displayName,
        avatar,
        streak,
        meetups,
      };
    }));
    if (load === latestLoad.current) setFriends(friendsList); // two loads at once: keep the newer list
  };

  useEffect(() => {
    if (!user) return;
    fetchFriends();
    // Sent by the Add Friends panel after a request was accepted or declined.
    window.addEventListener("friends-changed", fetchFriends);
    return () => window.removeEventListener("friends-changed", fetchFriends);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  return (
    <div className="w-full">
      {selectedFriend ? (
        <FriendInfo
          friendId={selectedFriend.friendId}
          connectionId={selectedFriend.connectionId}
          currentUserId={user.uid}
          streak={selectedFriend.streak}
          meetups={selectedFriend.meetups}
          friendUsername={selectedFriend.friendUsername}
          friendProfilePicUrl={selectedFriend.friendProfilePicUrl}
          onClose={() => setSelectedFriend(null)}
          onFriendRemoved={fetchFriends}
        />
      ) : (
        <>
          <h2 className="text-2xl font-semibold mb-4">Your Friends</h2>
          <div className="space-y-2">
            {friends === null ? (
              <div className="text-gray-500">
                Loading...
              </div>
            ) : friends.length === 0 ? (
              <div className="text-gray-500">
                No friends yet. Add friends to see them here!
              </div>
            ) : (
              friends.map(friend => (
                <button
                  key={friend.friendId}
                  className="flex items-center gap-4 w-full bg-white rounded shadow p-3 hover:bg-gray-50 transition border cursor-pointer"
                  onClick={() => setSelectedFriend({ friendId: friend.friendId, connectionId: friend.connectionId, streak: friend.streak, meetups: friend.meetups, friendUsername: friend.displayName, friendProfilePicUrl: friend.avatar })} // Pass meetups to FriendInfo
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
            <FriendsList user={u} />
          </MainContent>
          <BottomNavbar />
        </>
      )}
    </PageProtected>
  );
}