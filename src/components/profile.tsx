import { useEffect, useState } from "react";
import { auth } from "@/app/firebaseConfig";
import { onAuthStateChanged, User } from "firebase/auth";
import { doc, updateDoc, getDoc } from "firebase/firestore";

import MainContent from "@/components/main-content";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import { fileToJpeg, uploadPhoto } from "@/lib/photos";
import { PHOTOS_ON } from "@/lib/features";

import { db } from "@/app/firebaseConfig";

export default function ProfileComponent() {
  const [user, setUser] = useState<any>(null);
  const [failed, setFailed] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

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
          <div><b>Points:</b> {user.points || 0}</div>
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
          {/* Add more fields if needed */}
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
