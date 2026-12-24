'use client';

import PageProtected from '@/components/authentication';
import { Button } from '@/components/ui/button';
import { useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';

import { sendFriendRequest as sendRequest } from '@/lib/friend-requests';
import { ALREADY_ASKED, isRefused, sendErrorText } from '@/lib/send-request';

function AddFriendInner() {
  const searchParams = useSearchParams();
  const friendId = (searchParams.get("id") || "").trim();
  const validId = /^[A-Za-z0-9_-]{6,128}$/.test(friendId);

  const [sending, setSending] = useState(false);

  const sendFriendRequest = async (targetUserId: string, userId: string) => {
    if (!userId || sending) return;
    setSending(true);
    try {
      const result = await sendRequest(userId, targetUserId);
      if (result === "self") alert("You cannot send a friend request to yourself.");
      else if (result === "already-friends") alert("You are already friends with this user.");
      else if (result === "already-asked") alert(ALREADY_ASKED);
      else alert("Friend request sent successfully!");
    } catch (err) {
      console.error("Error sending request:", err);
      alert(sendErrorText(err));
      if (!isRefused(err)) {
        setSending(false); // stay here, so the button can be tapped again
        return;
      }
    }
    window.location.replace("/home");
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
            <Button disabled={sending} onClick={() => sendFriendRequest(friendId, user.uid)}>{sending ? "Sending..." : "Send friend request"}</Button>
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
