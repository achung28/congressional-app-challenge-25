// Firebase Admin for API routes (server only). Never import this from a "use client" file.
//
// Production: set FIREBASE_SERVICE_ACCOUNT in Vercel to the service-account JSON
// (Firebase console → Project settings → Service accounts → Generate new private key).
// Local emulator: set FIRESTORE_EMULATOR_HOST / FIREBASE_AUTH_EMULATOR_HOST and GCLOUD_PROJECT instead.
import { App, cert, getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";

let app: App | undefined;

export function serviceAccount(): { project_id: string; client_email: string; private_key: string } | null {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (!raw) return null;
  return JSON.parse(raw);
}

function adminApp(): App {
  if (app) return app;
  if (getApps().length) return (app = getApps()[0]);
  const sa = serviceAccount();
  if (sa) {
    app = initializeApp({ credential: cert({ projectId: sa.project_id, clientEmail: sa.client_email, privateKey: sa.private_key }) });
  } else if (process.env.FIRESTORE_EMULATOR_HOST || process.env.FIREBASE_AUTH_EMULATOR_HOST) {
    app = initializeApp({ projectId: process.env.GCLOUD_PROJECT || "demo-unreel" });
  } else {
    throw new Error("FIREBASE_SERVICE_ACCOUNT is not set: the server can't talk to Firebase.");
  }
  return app;
}

export const adminDb = () => getFirestore(adminApp());
export const adminAuth = () => getAuth(adminApp());
