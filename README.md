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
| `REQUIRE_VERIFIED_EMAIL` | Vercel (optional) | On by default: logging meetups and using AI need a confirmed email. Set to `false` to switch off. |
| `IMGBB_API_KEY` | Vercel (server only) | **Required for photos** (meetup selfies, profile photos). Uploads now go through `/api/upload`, so the key never reaches the browser. |
| `OPENAI_MODEL` | Vercel (optional) | Which OpenAI model the AI features use. Default `gpt-6-luna` (OpenAI switches `gpt-4o-mini` off on 14 Jan 2027; until then `gpt-4o-mini` still works here as a way back). It must accept images. |
| `NEXT_PUBLIC_RECAPTCHA_SITE_KEY` | Vercel (optional) | Turns on Firebase App Check (reCAPTCHA Enterprise). Enforce it in Firebase console → App Check afterwards. |

### Use a new Firebase project
- Put the new project's web app settings (Firebase console → Project settings → General → Your apps) in `src/app/firebaseConfig.js`. `FIREBASE_SERVICE_ACCOUNT` must come from the same project.
- Switch on automatic clean-up (TTL) of old records: Google Cloud console → Firestore → your database → Time-to-live → Create Policy, once for the collection group `usage` and once for `qrRedemptions`, both with the field `expireAt`. This needs billing on that project.

### Firestore security rules
The rules are in `firestore.rules`. Deploy them **together with** the app:
```
firebase deploy --only firestore:rules
```
Points, streaks, meetups, friendships and the leaderboard are written only by the API routes in `src/app/api/`. The rules block the browser from changing them.

### Run locally against the Firebase emulators
```
firebase emulators:start --only auth,firestore --project demo-unreel
```
- Point the client at the emulators (`connectAuthEmulator` / `connectFirestoreEmulator`).
- Start the app with `FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099 GCLOUD_PROJECT=demo-unreel`.
