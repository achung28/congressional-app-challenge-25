"use client";

import { useEffect, useRef, useState } from "react";

import { cn, cleanDisplayName, MAX_DISPLAY_NAME } from "@/lib/utils"
import { createProfile, profileErrorText, profileFound, profileMissing } from "@/lib/create-profile"
import ChooseName from "@/components/choose-name"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import Link from "next/link"

import { User } from "firebase/auth";

import { auth } from "@/app/firebaseConfig";
import { createUserWithEmailAndPassword, signInWithEmailAndPassword, onAuthStateChanged, sendPasswordResetEmail } from "firebase/auth";

import { useRouter } from 'next/navigation';

// Short, friendly messages for Firebase sign-in and sign-up errors, shown under the form.
function authErrorText(error: unknown, fallback: string): string {
  const code = error && typeof error === "object" && "code" in error ? String((error as { code: unknown }).code) : "";
  switch (code) {
    case "auth/invalid-credential":
    case "auth/invalid-login-credentials":
    case "auth/wrong-password":
    case "auth/user-not-found":
      return "Wrong email or password.";
    case "auth/invalid-email":
      return "That email address doesn't look right.";
    case "auth/email-already-in-use":
      return "There's already an account with that email. Try signing in instead.";
    case "auth/weak-password":
      return "Choose a password with at least 6 characters.";
    case "auth/too-many-requests":
      return "Too many attempts. Please wait a few minutes and try again.";
    case "auth/network-request-failed":
      return "Couldn't reach the server. Check your connection and try again.";
    case "auth/user-disabled":
      return "This account has been turned off.";
    case "auth/operation-not-allowed":
    case "auth/configuration-not-found":
      console.error("Email/Password sign-in is not switched on in Firebase:", code);
      return "Signing in with email isn't switched on for UnReel yet.";
    default:
      console.error("Sign-in or sign-up failed:", error);
      return fallback;
  }
}

function FormError({ text }: { text: string }) {
  if (!text) return null;
  return <p role="alert" className="text-sm text-red-600">{text}</p>;
}

export function SignInForm({
  className,
  ...props
}: React.ComponentPropsWithoutRef<"div">) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [resetMessage, setResetMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [resetSending, setResetSending] = useState(false);
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false); // stays on after a good sign-in, until Home opens

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (user) {
        router.replace("/home");
      }
    });

    return () => unsubscribe();
  }, [router]);

  const handleForgotPassword = async () => {
    setResetMessage(null);
    const email = (formRef.current?.elements.namedItem("email") as HTMLInputElement | null)?.value.trim() || "";
    if (!email) {
      setResetMessage({ ok: false, text: "Type your email above first, then tap \"Forgot your password?\" again." });
      return;
    }
    setResetSending(true);
    try {
      await sendPasswordResetEmail(auth, email);
      // Same message whether or not the account exists, so this can't be used to check who has an account.
      setResetMessage({ ok: true, text: "If an account exists for that email, a reset link is on its way. Check your inbox and spam folder." });
    } catch (error) {
      const code = (error && typeof error === "object" && "code" in error) ? (error as any).code : "";
      if (code === "auth/user-not-found") {
        setResetMessage({ ok: true, text: "If an account exists for that email, a reset link is on its way. Check your inbox and spam folder." });
      } else if (code === "auth/invalid-email") {
        setResetMessage({ ok: false, text: "That email address doesn't look right." });
      } else if (code === "auth/too-many-requests") {
        setResetMessage({ ok: false, text: "Too many attempts. Please wait a few minutes and try again." });
      } else {
        setResetMessage({ ok: false, text: "Couldn't send the reset email. Please try again." });
      }
    } finally {
      setResetSending(false);
    }
  };

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    const email = (e.target as any).email.value;
    const password = (e.target as any).password.value;
    setFormError("");

    setBusy(true);
    try {
      await signInWithEmailAndPassword(auth, email, password);
      router.replace("/home");
    } catch (error) {
      setBusy(false);
      setFormError(authErrorText(error, "Couldn't sign in. Please try again."));
    }
  };

  return (
    <div className={cn("flex flex-col gap-6", className)} {...props}>
      <Card>
        <CardHeader>
          <CardTitle className="text-2xl"><h1>Sign In</h1></CardTitle>
          <CardDescription>
            Enter your email below to sign in to your account
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form ref={formRef} onSubmit={handleSignIn}>
            <div className="flex flex-col gap-6">
              <div className="grid gap-2">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="you@example.com"
                  required
                />
              </div>
              <div className="grid gap-2">
                <div className="flex items-center">
                  <Label htmlFor="password">Password</Label>
                  <button
                    type="button"
                    onClick={handleForgotPassword}
                    disabled={resetSending}
                    className="ml-auto inline-block text-sm underline-offset-4 hover:underline cursor-pointer disabled:opacity-50"
                  >
                    {resetSending ? "Sending..." : "Forgot your password?"}
                  </button>
                </div>
                <Input id="password" type="password" required />
                {resetMessage && (
                  <p role="status" className={`text-sm ${resetMessage.ok ? "text-green-600" : "text-red-600"}`}>
                    {resetMessage.text}
                  </p>
                )}
              </div>
              <FormError text={formError} />
              <Button type="submit" className="w-full" disabled={busy}>
                {busy ? "Signing in..." : "Sign In"}
              </Button>
            </div>
            <div className="mt-4 text-center text-sm">
              Don&apos;t have an account?{" "}
              <Link href="/sign-up" className="underline underline-offset-4">
                Sign Up
              </Link>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}










export function SignUpForm({
  className,
  ...props
}: React.ComponentPropsWithoutRef<"div">) {
  const router = useRouter();
  // While a new account is being set up, don't jump to /home: the profile must be saved first,
  // then the new user goes to /tutorial.
  const signingUp = useRef(false);
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false); // stays on after a good sign-up, until the tutorial opens
  // The login was made but the profile maybe not: the name form finishes the sign-up.
  const [unfinished, setUnfinished] = useState<{ user: User; name: string; error: string } | null>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (user && !signingUp.current) {
        router.replace("/home");
      }
    });

    return () => unsubscribe();
  }, [router]);

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    const email = (e.target as any).email.value;
    const password = (e.target as any).password.value;
    const displayName = cleanDisplayName((e.target as any).displayName.value);
    setFormError("");
    if (!displayName) {
      setFormError("Please enter a display name.");
      return;
    }

    signingUp.current = true;
    setBusy(true);
    try {
      const userCredential = await createUserWithEmailAndPassword(auth, email, password);
      const result = await createProfile(userCredential.user, displayName);
      if (!result.ok) {
        const error = profileErrorText(result.error);
        // Name refused: remove the half-made login so the same email can try again. After any other error the
        // profile may have been saved, so keep the login (without it the name would stay taken for good).
        if (result.refused && await userCredential.user.delete().then(() => true, () => false)) {
          signingUp.current = false;
          setBusy(false);
          setFormError(error);
        } else {
          setUnfinished({ user: userCredential.user, name: displayName, error });
        }
        return;
      }

      router.replace("/tutorial");
    } catch (error) {
      signingUp.current = false;
      setBusy(false);
      setFormError(authErrorText(error, "Sign-up failed. Please try again."));
    }
  };

  if (unfinished) return <ChooseName {...unfinished} onDone={() => router.replace("/tutorial")} />;

  return (
    <div className={cn("flex flex-col gap-6", className)} {...props}>
      <Card>
        <CardHeader>
          <CardTitle className="text-2xl"><h1>Sign Up</h1></CardTitle>
          <CardDescription>
            Enter your information below to create an account
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSignUp}>
            <div className="flex flex-col gap-6">
              <div className="grid gap-2">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="you@example.com"
                  required
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="displayName">Display Name</Label>
                <Input
                  id="displayName"
                  type="text"
                  maxLength={MAX_DISPLAY_NAME}
                  required
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="password">Password</Label>
                <Input id="password" type="password" minLength={6} required />
              </div>
              <FormError text={formError} />
              <Button type="submit" className="w-full" disabled={busy}>
                {busy ? "Signing up..." : "Sign Up"}
              </Button>
            </div>
            <div className="mt-4 text-center text-sm">
              Already have an account?{" "}
              <Link href="/sign-in" className="underline underline-offset-4">
                Sign In
              </Link>
            </div>
            <p className="mt-2 text-center text-xs text-gray-600">
              See what UnReel stores and who can see it:{" "}
              <Link href="/privacy" className="underline underline-offset-4">Privacy</Link>
            </p>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}

interface PageProtectedProps {
  children: (user: User) => React.ReactNode;
}

export default function PageProtected({ children }: PageProtectedProps) {
  const [user, setUser] = useState<User | null | undefined>(undefined);
  const [noProfile, setNoProfile] = useState(false);
  const router = useRouter();

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      if (currentUser) {
        setUser(currentUser);
        // The page shows right away; only a certain "there is no profile" changes it.
        profileMissing(currentUser.uid).then((missing) => {
          if (auth.currentUser?.uid === currentUser.uid) setNoProfile(missing);
        });
      } else {
        setUser(null);
        setNoProfile(false);
        router.replace('/sign-in');
      }
    });

    return () => unsubscribe();
  }, [router]);

  // The sign-up may have been finished in another tab while the name form is open here.
  useEffect(() => {
    if (!noProfile) return;
    const look = async () => {
      const uid = auth.currentUser?.uid;
      if (document.visibilityState === "visible" && uid && await profileFound(uid)) setNoProfile(false);
    };
    document.addEventListener("visibilitychange", look);
    return () => document.removeEventListener("visibilitychange", look);
  }, [noProfile]);

  if (user === undefined) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <p className="p-4">Loading...</p>
      </div>
    );
  }

  if (user === null) {
    return null; // briefly show nothing while redirecting
  }

  if (noProfile) {
    return (
      <div className="mx-auto flex min-h-screen w-full max-w-sm flex-col justify-center p-6">
        <ChooseName user={user} onDone={() => setNoProfile(false)} />
      </div>
    );
  }

  return <>{children(user)}</>;
}