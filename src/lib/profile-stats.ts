/** The answer of /api/profile/stats. */
export type ProfileStats = {
  bio: string;
  longestStreak: number;
  friends?: number; // only for yourself
  friendsInCommon?: number; // only for a friend
  badges: { streak10: boolean; streak100: boolean; top10: boolean };
};
