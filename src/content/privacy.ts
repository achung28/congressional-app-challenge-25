// Privacy page text. Edit the wording here; the page layout is in src/app/privacy/page.tsx.
// Keep it true to what the code does: if a feature changes what data is collected, update this too.

export const privacyUpdated = "30 December 2026";

export const privacySections: { heading: string; points: string[] }[] = [
  {
    heading: "What UnReel stores about you",
    points: [
      "Your email address and password, kept by Firebase Authentication (Google). We never see your password.",
      "Your display name, profile picture link, points, longest streak and the short text about yourself, if you write one.",
      "Your friends and the friend requests you send and receive.",
      "Each meetup you log: the date and time, and who scanned. Both phones' locations are only used to check you were together (within 100 m, or up to 250 m when a phone can't tell its place exactly); they aren't saved.",
      "Selfies and captions that were added to meetups earlier. Adding photos is switched off for now.",
      "A record of each QR code that was used, with who showed it and who scanned it, so each person can use a code only once.",
      "How many times you used the AI features and the friend search each day, so we can apply daily limits.",
    ],
  },
  {
    heading: "Who can see it",
    points: [
      "Everyone signed in can see the leaderboard: display names, profile pictures, points and streaks. Nobody else's email is shown there.",
      "The streak list shows both friends' names together.",
      "Anyone signed in who knows your exact email address can find your display name and picture.",
      "Your friends can see your short text, your longest streak, your badges and how many friends you have in common.",
      "Your friends can see your display name, profile picture and the meetups you share with them, with any selfie and caption added earlier.",
      "When you send someone a friend request, they see your email address. Until you have confirmed that address, it says \"address not confirmed\" next to it.",
      "Meetup locations aren't saved, so nobody can see them. Meetups logged before 15 December 2026 may still hold the location of the phone that scanned, which the two friends in that meetup can read; removing the friend or deleting your account removes it.",
    ],
  },
  {
    heading: "Other services UnReel uses",
    points: [
      "Firebase (Google) stores your account and app data.",
      "Vercel hosts the website.",
      "imgbb hosts the selfies and profile pictures that were added earlier. Anyone with the link to such a photo can open it. UnReel sends no new photos there.",
      "OpenAI writes meetup ideas (it receives your friend's display name, the dates of your meetups together and any captions added earlier), only when you or that friend presses the button.",
      "ui-avatars.com makes your profile picture, your initials, from your display name.",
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
      "We keep your meetups until you or the friend you met deletes the account, or until one of you removes the other as a friend.",
      "Settings → Delete Account removes your account, profile, friendships, friend requests and every meetup you were part of, including their locations.",
      "Removing a friend deletes the meetups you shared with them. The records of used QR codes are not removed by this, and neither is the day that counted last for the two of you, so the same day can't earn points twice.",
      "Photos that were uploaded to imgbb earlier are not deleted by UnReel; only the app's link to them is removed.",
    ],
  },
  {
    heading: "Questions",
    points: [
      "UnReel is made by the students named on the About page. Ask them, or ask a parent or teacher to contact them for you.",
    ],
  },
];
