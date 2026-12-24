A reverse social media app coded by two high school students for the Congressional App Challenge

## Inspiration

## Goal

## blah blah blah


## Developer setup

### Environment variables
| Name | Where | What |
|---|---|---|
| `FIREBASE_SERVICE_ACCOUNT` | Vercel (server only) | Service-account JSON from Firebase console → Project settings → Service accounts. The API routes need it for meetups, friends, the leaderboard and account deletion. |
| `OPENAI_API_KEY` | Vercel (server only) | For meetup ideas and selfie captions. Without it the app still builds; the AI buttons say AI isn't set up. |
| `QR_SIGNING_SECRET` | Vercel (optional) | Signs the meetup QR codes and hides the location in them. If it's not set, a secret is derived from the service-account key. |
| `REQUIRE_VERIFIED_EMAIL` | Vercel (optional) | On by default: logging meetups (for both friends: the one who scans and the one who shows the code), using AI and uploading photos need a confirmed email. Set to `false` to switch off. |
| `IMGBB_API_KEY` | Vercel (server only) | Not used while photos are off (see "Photos are off for now"). It was the key for uploading meetup selfies and profile photos through `/api/upload`. |
| `OPENAI_MODEL` | Vercel (optional) | Which OpenAI model the AI features use. Default `gpt-6-luna` (OpenAI switches `gpt-4o-mini` off on 14 Jan 2027; until then `gpt-4o-mini` still works here as a way back). It must accept images. |
| `NEXT_PUBLIC_RECAPTCHA_SITE_KEY` | Vercel (optional) | Turns on Firebase App Check (reCAPTCHA Enterprise). Enforce it in Firebase console → App Check afterwards. |

### Use a new Firebase project
Do these in order.
1. Firebase console → Firestore Database → Create database. Keep the name `(default)`.
2. Firebase console → Authentication → Sign-in method: switch on Email/Password.
3. In Vercel, set the environment variables from the table above. `FIREBASE_SERVICE_ACCOUNT` must come from the same Firebase project. Leave `IMGBB_API_KEY` out while photos are off. The OpenAI account behind `OPENAI_API_KEY` needs paid credit.
4. Put the project's web app settings (Firebase console → Project settings → General → Your apps) in `src/app/firebaseConfig.js`.
5. Deploy the app: push, or press Redeploy in Vercel. A changed Vercel variable only counts after a new deploy.
6. Right after that, run `firebase login`, then `firebase deploy --only firestore:rules --project unreeled-7a12a`. The repo has no `.firebaserc`, so the command names the project (use your own project ID for another one).
7. Switch on automatic clean-up (TTL) of old records: Google Cloud console → Firestore → your database → Time-to-live → Create Policy, once each for the collection groups `usage`, `qrRedemptions` and `pairDays`, all with the field `expireAt`. This needs billing on that project, so also set a budget alert (Google Cloud console → Billing → Budgets & alerts).
8. Check the live site: sign up two accounts, confirm both emails, add each other as friends, then scan from two phones standing together.

### Photos are off for now
The launch version has no photos: no meetup selfies with captions, and no new profile pictures. Meetups, streaks and points work without them. The old host, imgbb, only allows people from 18. The switch is `PHOTOS_ON` in `src/lib/features.ts`; while it is `false`, `/api/upload` and `/api/generate-caption` refuse every request. Photos from before stay visible.

To bring photos back with a new host:
1. Send the photo to the new host in `src/app/api/upload/route.ts` and set its key in Vercel.
2. Allow the new host's address in `next.config.ts`, `src/lib/server/images.ts`, `src/app/api/upload/route.ts`, `src/app/api/generate-caption/route.ts` and `firestore.rules` (`okAvatar` and `selfie_url`).
3. Update the texts about photos in `src/content/privacy.ts` and `OLD_PHOTOS_NOTE` in `src/lib/features.ts`.
4. Set `PHOTOS_ON` to `true`, deploy the app and then the rules.

### Firestore security rules
The rules are in `firestore.rules`. Deploy the app first and the rules right after it (an older app still removes friends from the browser, which the rules no longer allow):
```
firebase deploy --only firestore:rules
```
Points, streaks, meetups, friendships and the leaderboard are written only by the API routes in `src/app/api/`. The rules block the browser from changing them.

### Run locally against the Firebase emulators
```
firebase emulators:start --only auth,firestore --project demo-unreel
```
- Point the client at the emulators (`connectAuthEmulator` / `connectFirestoreEmulator`) and set `projectId` in `src/app/firebaseConfig.js` to `demo-unreel`, the same name as the server, or friends and meetups don't show up. Change it back before you commit.
- Start the app with `FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099 GCLOUD_PROJECT=demo-unreel`.
