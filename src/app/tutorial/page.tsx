"use client";

import MainContent from "@/components/main-content"
import ConfirmEmailBox from "@/components/confirm-email-box"
import { Button } from "@/components/ui/button"
import { useRouter } from "next/navigation"
import { PHOTOS_ON } from "@/lib/features"

export default function Tutorial() {
  const router = useRouter();
  return (
    <MainContent>
      <h1 className="text-2xl font-bold mb-2">Tutorial: How to use UnReel</h1>
      <ConfirmEmailBox className="mb-4" />
      UnReel is a platform that makes it easy to track in-person meetups with your friends while having some friendly competition.
      <br />
      <br />
      When you sign up, we send you an email. Open the link in it, look in spam too: you need this before you can scan a friend.
      <br />
      <br />
      To start a streak, tap the add-friend icon at the top right. Type your friend’s email, tap Search and then Add (your friend has to accept), or tap Send friend link (your friend sends you a request and you accept it).
      <br />
      <br />
      Once you’re added as friends, you can meet up with your friend in person. Then, open the app and tap the Scan tab at the bottom of your screen. Allow camera and location: scanning won’t work without them, and both phones must be within 100 metres.
      <br />
      <br />
      Once permissions are granted, you can either scan your friend’s QR code or tap your own QR code (also at the bottom of the screen) to enlarge it so your friend can scan you.{PHOTOS_ON && " After you’ve scanned, take a photo together to remember the meetup!"}
      <br />
      <br />
      On the home page, click on any friend you have added to see the friendship information{PHOTOS_ON ? ", past meetups, and any selfies taken" : " and past meetups"}.
      <br />
      <br />
      It’s as simple as that!
      <br />
      <br />

      <Button onClick={() => router.push("/home")}>Go to home page</Button>
    </MainContent>
  )
}
