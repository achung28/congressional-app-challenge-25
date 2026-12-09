'use client';

import Image from "next/image";

import PageProtected from "@/components/authentication";
import TopNavbar from "@/components/top-navbar";
import BottomNavbar from "@/components/bottom-navbar";
import MainContent from "@/components/main-content";

import { apiFetch, ApiError } from "@/lib/api";
import { useEffect, useState } from "react";

interface UserData {
  id: string;
  displayName: string;
  points: number;
  avatar: string;
}

type StreakEntry = {
  id: string;
  userA: UserData;
  userB: UserData;
  streak: number;
};

export default function Leaderboard() {
  const [users, setUsers] = useState<UserData[]>([]);
  const [topStreaks, setTopStreaks] = useState<StreakEntry[] | null>(null);

  // The server builds the leaderboard: names, avatars and scores only, live streaks only.
  useEffect(() => {
    let active = true;
    apiFetch<{ users: UserData[]; streaks: StreakEntry[] }>("/api/leaderboard")
      .then((data) => {
        if (!active) return;
        setUsers(data.users);
        setTopStreaks(data.streaks);
      })
      .catch((err) => {
        if (!active) return; // left the page while it was loading
        // Signed out: the page sends you to sign in, nothing to report.
        if (!(err instanceof ApiError && err.status === 401)) console.error("Failed to load leaderboard", err);
        setTopStreaks([]);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <PageProtected>
      {(user) => {
        return (
          <>
            <TopNavbar />
            <MainContent>
              <h1 className="text-2xl font-bold mb-2">🏆 Leaderboards</h1>
              <div>
                <p className="mb-4 text-gray-600">Top 10 users of all time</p>
                <ol className="space-y-2">
                  {users.map((u, index) => {
                    const isCurrentUser = u.id === user.uid;
                    return (
                      <li
                        key={u.id}
                        className={`rounded-lg shadow px-4 py-3 flex items-center justify-between ${isCurrentUser
                          ? "bg-yellow-100 border border-yellow-300"
                          : "bg-white"
                          }`}
                      >
                        <div className="flex items-center space-x-3 min-w-0 flex-1">
                          <span className="text-xl font-semibold text-gray-700 w-6 text-right shrink-0">
                            {index + 1}.
                          </span>
                          <Image
                            src={u.avatar || "/Portrait_Placeholder.png"}
                            alt={`${u.displayName}'s avatar`}
                            className="w-8 h-8 rounded-full border object-cover object-center shrink-0"
                            width={32}
                            height={32}
                          />
                          <span className="font-medium text-gray-800 truncate" title={u.displayName}>
                            {u.displayName}
                          </span>
                          {isCurrentUser && (
                              <span className="shrink-0 text-xs font-semibold text-yellow-600 bg-yellow-200 px-2 py-0.5 rounded-full">
                                You
                              </span>
                            )}
                        </div>
                        <span className="text-orange-500 font-bold shrink-0 ml-3">
                          {u.points} pts
                        </span>
                      </li>
                    );
                  })}
                </ol>
              </div>
              <br />
              <div>
                <p className="mb-4 text-gray-600">Top 10 Streaks</p>
                <ol className="space-y-2">
                  {topStreaks === null ? (
                    <p>Loading...</p>
                  ) : topStreaks.length === 0 ? (
                    <p>No streaks yet. Start one with a friend!</p>
                  ) : (
                    topStreaks.map(({ id, userA, userB, streak }, index) => {
                      const isCurrentUserInvolved =
                        userA.id === user.uid || userB.id === user.uid;
                      return (
                        <li
                          key={id}
                          className={`rounded-lg shadow px-4 py-3 flex items-center justify-between ${isCurrentUserInvolved
                            ? "bg-yellow-100 border border-yellow-300"
                            : "bg-white"
                            }`}
                        >
                          <div className="flex items-center space-x-3 min-w-0 flex-1">
                            <span className="text-xl font-semibold text-gray-700 w-6 text-right shrink-0">
                              {index + 1}.
                            </span>
                            <div className="flex -space-x-4 shrink-0">
                              <Image
                                src={userA.avatar}
                                alt={`${userA.displayName}'s avatar`}
                                className="w-8 h-8 rounded-full border-2 border-white object-cover object-center"
                                width={32}
                                height={32}
                              />
                              <Image
                                src={userB.avatar}
                                alt={`${userB.displayName}'s avatar`}
                                className="w-8 h-8 rounded-full border-2 border-white object-cover object-center"
                                width={32}
                                height={32}
                              />
                            </div>
                            <span
                              className="font-medium text-gray-800 truncate"
                              title={`${userA.displayName} & ${userB.displayName}`}
                            >
                              {userA.displayName} & {userB.displayName}
                            </span>
                            {isCurrentUserInvolved && (
                              <span className="shrink-0 text-xs font-semibold text-yellow-600 bg-yellow-200 px-2 py-0.5 rounded-full">
                                You
                              </span>
                            )}
                          </div>
                          <span className="text-orange-500 font-bold flex items-center gap-1 shrink-0 ml-3">
                            {streak}
                            <span className="text-2xl">🔥</span>
                          </span>
                        </li>
                      );
                    })
                  )}
                </ol>
              </div>
            </MainContent>
            <BottomNavbar />
          </>
        );
      }}
    </PageProtected>
  );
}
