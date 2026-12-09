'use client';

import PageProtected from '@/components/authentication';
import { Button } from '@/components/ui/button';
import { useSearchParams } from 'next/navigation';
import { Suspense } from 'react';

import { sendFriendRequest as sendRequest } from '@/lib/friend-requests';

function AddFriendInner() {
  const searchParams = useSearchParams();
  const friendId = (searchParams.get("id") || "").trim();
  const validId = /^[A-Za-z0-9_-]{6,128}$/.test(friendId);

  const sendFriendRequest = async (targetUserId: string, userId: string) => {
    if (!userId) return;
    try {
      const result = await sendRequest(userId, targetUserId);
      if (result === "self") alert("You cannot send a friend request to yourself.");
      else if (result === "already-friends") alert("You are already friends with this user.");
      else alert("Friend request sent successfully!");
    } catch (err) {
      console.error("Error sending request:", err);
      alert("This friend link doesn't match anyone. Ask your friend to send it again.");
    }
  };

  return (
    <PageProtected>
      {(user) => (
        <div className="p-6 space-y-4">
          {!validId ? (
            <p>This friend link is missing or broken. Ask your friend to send it again.</p>
          ) : friendId === user.uid ? (
            <p>This is your own friend link. Send it to a friend so they can add you.</p>
          ) : (
            <Button onClick={async () => { await sendFriendRequest(friendId, user.uid); window.location.replace("/home") }}>Send friend request</Button>
          )}
          <Button variant="outline" onClick={() => window.location.replace("/home")}>Go home</Button>
        </div>
      )}
    </PageProtected>
  );
}

export default function AddFriend() {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <AddFriendInner />
    </Suspense>
  );
}
