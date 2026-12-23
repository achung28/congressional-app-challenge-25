import { initializeApp, getApps } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from "firebase/app-check";

const firebaseConfig = {
  apiKey: "AIzaSyBjkmPpx-njIyGIJKE1lghfz0mNt8g94i4",
  authDomain: "unreeled-7a12a.firebaseapp.com",
  projectId: "unreeled-7a12a",
  storageBucket: "unreeled-7a12a.firebasestorage.app",
  messagingSenderId: "582655841524",
  appId: "1:582655841524:web:eb5c8a8319df0f91d83aa1",
  measurementId: "G-DPJRP0JTGP"
};

// Initialize Firebase
let app;
if (!getApps().length) {
  app = initializeApp(firebaseConfig);
} else {
  app = getApps()[0];
}

// App Check (blocks scripts and bots that aren't this website). Off until a reCAPTCHA Enterprise site key
// is set in NEXT_PUBLIC_RECAPTCHA_SITE_KEY; then turn on enforcement in Firebase console → App Check.
if (typeof window !== "undefined" && process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY && !globalThis.__unreelAppCheck) {
  globalThis.__unreelAppCheck = initializeAppCheck(app, {
    provider: new ReCaptchaEnterpriseProvider(process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY),
    isTokenAutoRefreshEnabled: true,
  });
}

// Get Auth and Firestore instances
export const auth = getAuth(app);
export const db = getFirestore(app);

export default firebaseConfig;
