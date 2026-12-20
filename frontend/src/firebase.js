import { getApp, getApps, initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider } from "firebase/auth";

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
};

const requiredConfig = [
  firebaseConfig.apiKey,
  firebaseConfig.authDomain,
  firebaseConfig.projectId,
  firebaseConfig.appId,
];

export const firebaseConfigurationError = requiredConfig.every(Boolean)
  ? ""
  : "Firebase Google sign-in is not configured for this frontend.";

const firebaseApp = firebaseConfigurationError
  ? null
  : getApps().some((app) => app.name === "shopkart-auth")
    ? getApp("shopkart-auth")
    : initializeApp(firebaseConfig, "shopkart-auth");

export const firebaseAuth = firebaseApp ? getAuth(firebaseApp) : null;
export const googleAuthProvider = firebaseAuth ? new GoogleAuthProvider() : null;
