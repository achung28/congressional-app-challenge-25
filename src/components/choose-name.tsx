"use client";

import { useState } from "react";
import { signOut, User } from "firebase/auth";
import { auth } from "@/app/firebaseConfig";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createProfile, profileErrorText } from "@/lib/create-profile";
import { cleanDisplayName, MAX_DISPLAY_NAME } from "@/lib/utils";

/** For a login without a profile (the line dropped during sign-up): finishes the sign-up. */
export default function ChooseName({ user, name = "", error = "", onDone }: {
  user: User; name?: string; error?: string; onDone: () => void;
}) {
  const [displayName, setDisplayName] = useState(name || user.displayName || "");
  const [formError, setFormError] = useState(error);
  const [busy, setBusy] = useState(false);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = cleanDisplayName(displayName);
    if (!cleaned) {
      setFormError("Please enter a display name.");
      return;
    }
    setFormError("");
    setBusy(true);
    const result = await createProfile(user, cleaned);
    if (result.ok) {
      onDone();
    } else {
      setBusy(false);
      setFormError(profileErrorText(result.error));
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-2xl"><h1>Choose your display name</h1></CardTitle>
        <CardDescription className="[overflow-wrap:anywhere]">
          Your sign-up as {user.email} isn&apos;t finished yet. Choose the name your friends will see.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={save} className="flex flex-col gap-6">
          <div className="grid gap-2">
            <Label htmlFor="newDisplayName">Display Name</Label>
            <Input
              id="newDisplayName"
              type="text"
              maxLength={MAX_DISPLAY_NAME}
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
            />
          </div>
          {formError && <p role="alert" className="text-sm text-red-600">{formError}</p>}
          <Button type="submit" className="w-full" disabled={busy}>
            {busy ? "Saving..." : "Save"}
          </Button>
          <button
            type="button"
            className="text-sm underline underline-offset-4 cursor-pointer"
            onClick={() => signOut(auth).then(() => window.location.replace("/sign-in"))}
          >
            Sign Out
          </button>
        </form>
      </CardContent>
    </Card>
  );
}
