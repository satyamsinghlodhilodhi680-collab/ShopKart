import { useEffect, useRef, useState } from "react";
import {
  getRedirectResult,
  signInWithPopup,
  signInWithRedirect,
} from "firebase/auth";
import {
  firebaseAuth,
  firebaseConfigurationError,
  googleAuthProvider,
} from "../firebase.js";

let redirectResultPromise;

function getSignInErrorMessage(error) {
  if (error.code === "auth/unauthorized-domain") {
    return "This domain is not authorized for Firebase Authentication.";
  }
  if (error.code === "auth/popup-closed-by-user") {
    return "Google sign-in was cancelled.";
  }
  return error.message || "Google sign-in could not be completed.";
}

export default function FirebaseGoogleSignInButton({ onCredential }) {
  const onCredentialRef = useRef(onCredential);
  const [loading, setLoading] = useState(Boolean(firebaseAuth));
  const [error, setError] = useState(firebaseConfigurationError);

  useEffect(() => {
    onCredentialRef.current = onCredential;
  }, [onCredential]);

  useEffect(() => {
    if (!firebaseAuth) return undefined;

    let active = true;
    redirectResultPromise ??= getRedirectResult(firebaseAuth);
    redirectResultPromise
      .then(async (result) => {
        if (!active || !result) return;
        const idToken = await result.user.getIdToken();
        await onCredentialRef.current(idToken);
      })
      .catch((signInError) => {
        if (active) setError(getSignInErrorMessage(signInError));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  async function handleSignIn() {
    if (!firebaseAuth || !googleAuthProvider) {
      setError(firebaseConfigurationError);
      return;
    }

    setError("");
    setLoading(true);
    try {
      const isMobileBrowser = /Android|iPhone|iPad|iPod/i.test(
        window.navigator.userAgent
      );
      if (isMobileBrowser) {
        await signInWithRedirect(firebaseAuth, googleAuthProvider);
        return;
      }

      const result = await signInWithPopup(firebaseAuth, googleAuthProvider);
      await onCredentialRef.current(await result.user.getIdToken());
    } catch (signInError) {
      setError(getSignInErrorMessage(signInError));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mt-5 w-full">
      <button
        type="button"
        onClick={handleSignIn}
        disabled={loading || !firebaseAuth}
        className="flex min-h-10 w-full items-center justify-center rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {loading ? "Connecting to Google…" : "Continue with Google"}
      </button>
      {error && (
        <p role="status" className="mt-2 text-center text-xs text-slate-600">
          {error}
        </p>
      )}
    </div>
  );
}
