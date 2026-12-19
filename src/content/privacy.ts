// Privacy page text. Edit the wording here; the page layout is in src/app/privacy/page.tsx.
// Keep it true to what the code does: if a feature changes what data is collected, update this too.

export const privacyUpdated = "15 December 2026";

export const privacySections: { heading: string; points: string[] }[] = [
  {
    heading: "What UnReel stores about you",
    points: [
      "Your email address and password, kept by Firebase Authentication (Google). We never see your password.",
      "Your display name, profile picture link and points.",
      "Your friends and the friend requests you send and receive.",
      "Each meetup you log: the date and time. Both phones' locations are only used to check you were together (within 100 m); they aren't saved.",
      "Selfies and captions you choose to add to a meetup.",
      "How many times you used the AI features and the friend search each day, so we can apply daily limits.",
    ],
  },
  {
    heading: "Who can see it",
    points: [
      "Everyone signed in can see the leaderboard: display names, profile pictures, points and streaks. Nobody else's email is shown there.",
      "Your friends can see your display name, profile picture and the meetups, selfies and captions you share with them.",
      "When you send someone a friend request, they see your email address so they know the request is really from you.",
      "Meetup locations aren't saved, so nobody can see them. Meetups logged before 15 December 2026 may still hold the location of the phone that scanned, which the two friends in that meetup can read; removing the friend or deleting your account removes it.",
    ],
  },
  {
    heading: "Other services UnReel uses",
    points: [
      "Firebase (Google) stores your account and app data.",
      "Vercel hosts the website.",
      "imgbb hosts selfies and profile pictures you upload. Anyone with the link to an uploaded image can open it.",
      "OpenAI writes selfie captions (it receives the selfie) and meetup ideas (it receives your friend's display name and your past meetup dates and captions), only when you press those buttons.",
      "ui-avatars.com makes your starting profile picture from your display name.",
    ],
  },
  {
    heading: "What we don't do",
    points: [
      "We don't sell your data or show ads.",
      "We don't use tracking or advertising analytics.",
    ],
  },
  {
    heading: "Deleting your data",
    points: [
      "Settings → Delete Account removes your account, profile, friendships, friend requests and every meetup you were part of, including their locations.",
      "Removing a friend deletes the meetups you shared with them.",
      "Images already uploaded to imgbb are not deleted by UnReel; only the app's link to them is removed.",
    ],
  },
  {
    heading: "Questions",
    points: [
      "UnReel is made by the students named on the About page. Ask them, or ask a parent or teacher to contact them for you.",
    ],
  },
];
