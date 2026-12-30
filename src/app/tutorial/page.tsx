"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { MailOpen, QrCode, UserPlus } from "lucide-react";
import MainContent from "@/components/main-content";
import ConfirmEmailBox from "@/components/confirm-email-box";
import { Button } from "@/components/ui/button";
import { PHOTOS_ON } from "@/lib/features";

// Every step has a small practice part. Nothing in it is saved or sent.
function Practice({ children }: { children: React.ReactNode }) {
  return (
    <div className="my-4 rounded-lg border bg-white p-4 text-center">
      <p className="mb-3 text-xs font-medium text-gray-600">Practice: nothing is saved or sent</p>
      <div aria-live="polite" className="flex min-h-32 flex-col items-center justify-center gap-3">{children}</div>
    </div>
  );
}

const round = "cursor-pointer rounded-full bg-blue-600 p-4 text-white shadow-md hover:bg-blue-700";

function EmailPractice() {
  const [opened, setOpened] = useState(false);
  if (opened) return <p className="font-medium text-green-700">Email confirmed. You can scan friends now.</p>;
  return (
    <>
      <button type="button" className={round} aria-label="Open the link in the email" onClick={() => setOpened(true)}><MailOpen /></button>
      <p>Tap the email to open its link.</p>
    </>
  );
}

function FriendPractice() {
  const [stage, setStage] = useState<"icon" | "found" | "sent">("icon");
  if (stage === "sent") return <p className="font-medium text-green-700">Request sent. Sam has to accept it.</p>;
  if (stage === "found") {
    return (
      <>
        <p>You searched for Sam&apos;s email and found Sam.</p>
        <Button onClick={() => setStage("sent")}>Add Sam</Button>
      </>
    );
  }
  return (
    <>
      <button type="button" className={round} aria-label="Add Friends" onClick={() => setStage("found")}><UserPlus /></button>
      <p>Tap the add-friend icon.</p>
    </>
  );
}

function ScanPractice() {
  const [scanned, setScanned] = useState(false);
  if (scanned) return <p className="font-medium text-green-700">Meetup logged with Sam!</p>;
  return (
    <>
      <button type="button" className="cursor-pointer rounded-lg border-4 border-blue-600 p-2" aria-label="Scan Sam's QR code" onClick={() => setScanned(true)}>
        <QrCode className="h-20 w-20" />
      </button>
      <p>Tap Sam&apos;s QR code to scan it.</p>
    </>
  );
}

function StreakPractice() {
  const [streak, setStreak] = useState(1);
  const [text, setText] = useState("You met Sam today.");
  return (
    <>
      <p className="text-3xl font-bold">{streak} <span aria-hidden="true">🔥</span></p>
      <p>{text}</p>
      <div className="flex flex-wrap justify-center gap-2">
        <Button onClick={() => { setStreak(streak + 1); setText("You met again the next day: one day more."); }}>Meet the next day</Button>
        <Button variant="outline" onClick={() => { setStreak(1); setText("You missed a day, so the streak starts again at 1."); }}>Miss a day</Button>
      </div>
    </>
  );
}

const STEPS = [
  {
    title: "Confirm your email",
    text: "When you sign up, we send you an email. Open the link in it. Look in spam too. You need this before you can scan a friend.",
    Try: EmailPractice,
  },
  {
    title: "Add a friend",
    text: "Tap the add-friend icon at the top right. Search for your friend’s email and tap Add, and your friend accepts. Or tap Send friend link: your friend sends you a request and you accept it.",
    Try: FriendPractice,
  },
  {
    title: "Meet up and scan",
    text: `Meet in person and open the Scan tab. Allow camera and location on both phones, and stay within 100 metres of each other. Scan your friend’s QR code, or tap your own code to enlarge it so your friend can scan you.${PHOTOS_ON ? " After that, take a photo together!" : ""}`,
    Try: ScanPractice,
  },
  {
    title: "Keep your streak going",
    text: "Meet the same friend again the next day and your streak grows. The person who scans gets more points the longer the streak is, and the friend gets one point.",
    Try: StreakPractice,
  },
  {
    title: "Make it yours",
    text: "In Profile, at the top left, you can change your name, write a short text about yourself and see your badges. On the home page, tap a friend to see your past meetups.",
    Try: null,
  },
];

export default function Tutorial() {
  const router = useRouter();
  const [index, setIndex] = useState(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);
  const { title, text, Try } = STEPS[index];
  const last = index === STEPS.length - 1;

  const go = (to: number) => {
    moved.current = true;
    setIndex(to);
  };
  // A screen reader reads the new step, and a small phone starts at its top.
  useEffect(() => {
    if (!moved.current) return;
    window.scrollTo(0, 0);
    heading.current?.focus({ preventScroll: true });
  }, [index]);

  return (
    <MainContent>
      <div className="mb-4 flex items-center justify-between gap-2">
        <h1 className="text-2xl font-bold">How to use UnReel</h1>
        {!last && <Button variant="ghost" onClick={() => router.push("/home")}>Skip</Button>}
      </div>
      <div className="mb-4 flex gap-1" aria-hidden="true">
        {STEPS.map((s, i) => <div key={s.title} className={`h-1.5 flex-1 rounded-full ${i <= index ? "bg-blue-600" : "bg-gray-300"}`} />)}
      </div>
      <p className="text-sm text-gray-600">Step {index + 1} of {STEPS.length}</p>
      <h2 ref={heading} tabIndex={-1} className="mb-2 text-xl font-semibold outline-none">{title}</h2>
      <p>{text}</p>
      {Try && <Practice key={title}><Try /></Practice>}
      {index === 0 && <ConfirmEmailBox className="mb-4" />}
      <div className="mt-6 flex justify-between gap-2">
        {index > 0 ? <Button variant="outline" onClick={() => go(index - 1)}>Back</Button> : <span />}
        {last ? <Button onClick={() => router.push("/home")}>Go to home page</Button> : <Button onClick={() => go(index + 1)}>Next</Button>}
      </div>
    </MainContent>
  );
}
