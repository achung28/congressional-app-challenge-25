import { useEffect, useState } from "react";
import { auth } from "@/app/firebaseConfig";
import { onAuthStateChanged } from "firebase/auth";
import { doc, updateDoc, getDoc } from "firebase/firestore";

import MainContent from "@/components/main-content";
import Image from "next/image";
import { fileToJpeg, uploadPhoto } from "@/lib/photos";

import { db } from "@/app/firebaseConfig";

export default function ProfileComponent() {
  const [user, setUser] = useState<any>(null);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (u) => {
      if (u) {
        // Fetch additional user data from Firestore
        try {
          const userDocRef = doc(db, "users", u.uid);
          const userDocSnap = await getDoc(userDocRef);
          if (userDocSnap.exists()) {
            setUser({
              ...u,
              ...userDocSnap.data(),
            });
          } else {
            setUser(u);
          }
        } catch (error) {
          setUser(u);
        }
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
            <label className="mt-2 inline-flex cursor-pointer items-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 has-[:disabled]:opacity-50">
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
            </label>
          </div>
          {/* Add more fields if needed */}
        </div>
      ) : (
        <div>Loading profile...</div>
      )}
    </MainContent>
  );
}
