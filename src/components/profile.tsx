import { useEffect, useState } from "react";
import { auth } from "@/app/firebaseConfig";
import { onAuthStateChanged, User } from "firebase/auth";
import { doc, updateDoc, getDoc } from "firebase/firestore";

import MainContent from "@/components/main-content";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import { fileToJpeg, uploadPhoto } from "@/lib/photos";
import { PHOTOS_ON } from "@/lib/features";
import { apiFetch } from "@/lib/api";
import type { ProfileStats } from "@/lib/profile-stats";
import Badges from "@/components/badges";
import EditBio from "@/components/edit-bio";
import EditName from "@/components/edit-name";
import LoadProblem from "@/components/load-problem";

import { db } from "@/app/firebaseConfig";

export default function ProfileComponent() {
  const [user, setUser] = useState<any>(null);
  const [failed, setFailed] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  const [stats, setStats] = useState<ProfileStats | null>(null);
  const [statsFailed, setStatsFailed] = useState(false);

  async function loadStats() {
    setStatsFailed(false);
    try {
      setStats(await apiFetch<ProfileStats>("/api/profile/stats", {}));
    } catch (err) {
      console.error("Error loading your stats:", err);
      setStatsFailed(true);
    }
  }

  // Points and picture come from Firestore. Without them show a message, never "Points: 0".
  async function load(u: User) {
    setFailed(false);
    try {
      const userDocSnap = await getDoc(doc(db, "users", u.uid));
      if (userDocSnap.exists()) {
        setUser({
          ...u,
          ...userDocSnap.data(),
        });
      } else {
        setFailed(true);
      }
    } catch {
      setFailed(true);
    }
  }

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (u) => {
      if (u) {
        load(u);
        loadStats();
      } else {
        setUser(null);
      }
    });

    return unsubscribe;
  }, []);

  return (
    <MainContent>
      {user ? (
        <div className="space-y-2">
          <h1 className="text-lg font-bold line-clamp-2 [overflow-wrap:anywhere]">{user.displayName}</h1>
          <EditName name={user.displayName} onSaved={() => { if (auth.currentUser) load(auth.currentUser); }} />
          <div><b>Avatar:</b> 
            <Image 
              src={user.avatar} 
              alt="User Avatar"
              width={64}
              height={64}
              className="w-24 h-24 rounded-full border mt-2 object-cover object-center"
            />
            {PHOTOS_ON && <label className="mt-2 inline-flex cursor-pointer items-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 has-[:disabled]:opacity-50">
              {uploadingAvatar ? "Uploading..." : "Change photo"}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="sr-only"
                disabled={uploadingAvatar}
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (!file || !user?.uid) return;
                  setUploadingAvatar(true);
                  try {
                    const url = await uploadPhoto(await fileToJpeg(file, 512, true));
                    await updateDoc(doc(db, "users", user.uid), { avatar: url });
                    setUser((prev: any) => ({ ...prev, avatar: url }));
                  } catch (err) {
                    alert(err instanceof Error ? err.message : "Couldn't change your photo. Please try again.");
                  } finally {
                    setUploadingAvatar(false);
                  }
                }}
              />
            </label>}
          </div>
          {statsFailed ? (
            <LoadProblem text="Couldn't load your stats and badges. Check your connection." onRetry={loadStats} />
          ) : stats === null ? (
            <p className="text-gray-600">Loading your stats...</p>
          ) : (
            <>
              <EditBio bio={stats.bio} onSaved={(bio) => setStats({ ...stats, bio })} />
              <dl className="grid grid-cols-3 gap-2 pt-2 text-center">
                {[["Points", user.points || 0], ["Longest streak", stats.longestStreak], ["Friends", stats.friends]].map(([label, value]) => (
                  <div key={label} className="flex flex-col-reverse rounded-lg border bg-white p-3">
                    <dt className="text-xs text-gray-600">{label}</dt>
                    <dd className="text-2xl font-bold">{value}</dd>
                  </div>
                ))}
              </dl>
              <h2 className="pt-2 font-bold">Badges</h2>
              <Badges badges={stats.badges} />
            </>
          )}
        </div>
      ) : failed ? (
        <div className="space-y-2">
          <p role="alert">Couldn&apos;t load your profile. Check your connection.</p>
          <Button onClick={() => { if (auth.currentUser) load(auth.currentUser); }}>Try again</Button>
        </div>
      ) : (
        <div>Loading profile...</div>
      )}
    </MainContent>
  );
}
