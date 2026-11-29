// Firebase initialization — configured for the public-voting-system project.
import { initializeApp } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';
import {
    getAuth,
    signInAnonymously,
    onAuthStateChanged,
    GoogleAuthProvider,
    signInWithPopup,
    signInWithRedirect,
    signInWithCredential,
    getRedirectResult,
    signOut,
    type User,
} from 'firebase/auth';
import { isCapacitorNative } from './platform';

const firebaseConfig = {
    apiKey: "AIzaSyBlwJEgBv5WaMUCJ4OdnUkS_AJOUmvtzSc",
    authDomain: "create-a-projec-bcd29.firebaseapp.com",
    projectId: "create-a-projec-bcd29",
    storageBucket: "create-a-projec-bcd29.firebasestorage.app",
    messagingSenderId: "947750687933",
    appId: "1:947750687933:web:0c4feac4919f48bd9a13d4",
};

export const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
export const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();

// Ensure every visitor has at least an anonymous Firebase auth session
// before any Firestore read/write — needed so security rules can check
// request.auth. This covers 七嘴八舌 (chatter), which stays fully anonymous.
let readyResolve: () => void;
export const authReady: Promise<void> = new Promise((resolve) => {
    readyResolve = resolve;
});

onAuthStateChanged(auth, (user) => {
    if (user) {
        readyResolve();
    } else {
        signInAnonymously(auth).catch((err) => {
            console.error('Anonymous sign-in failed', err);
            readyResolve();
        });
    }
});

// ---------- Google sign-in (required for voting + organizations) ----------
// Three distinct sign-in paths, chosen automatically by environment:
//
// 1. Native app (Capacitor/Android): uses @capacitor-firebase/authentication,
//    which calls the device's native Google account picker (Google Play
//    Services) — not a web browser flow at all, so Google's embedded-webview
//    block does not apply. The native plugin signs the user into its own
//    Firebase Auth instance; we then take the returned ID token and feed it
//    into the Web SDK's signInWithCredential so `auth` (used by Firestore
//    reads/writes throughout the app) reflects the same signed-in user.
// 2. Desktop/mobile web, popup allowed: signInWithPopup (fastest, no reload).
// 3. Web, popup blocked/unsupported: falls back to signInWithRedirect.

export interface GoogleIdentity {
    uid: string;
    displayNameHint: string; // Google display name, used only as a hint — app keeps its own anonymous handle
    email: string | null;
}

let currentGoogleUser: User | null = null;
onAuthStateChanged(auth, (user) => {
    currentGoogleUser = user && !user.isAnonymous ? user : null;
});

export function getGoogleIdentity(): GoogleIdentity | null {
    if (!currentGoogleUser) return null;
    return {
        uid: currentGoogleUser.uid,
        displayNameHint: currentGoogleUser.displayName || '',
        email: currentGoogleUser.email,
    };
}

const POPUP_FALLBACK_ERROR_CODES = new Set([
    'auth/popup-blocked',
    'auth/popup-closed-by-user',
    'auth/cancelled-popup-request',
    'auth/operation-not-supported-in-this-environment',
]);

async function signInNative(): Promise<GoogleIdentity> {
    // Dynamic import so the web bundle never needs this plugin's native
    // bridge code unless actually running inside the Capacitor shell.
    const { FirebaseAuthentication } = await import('@capacitor-firebase/authentication');
    // useCredentialManager defaults to true in recent plugin versions,
    // switching to Android's newer Credential Manager API. That API has
    // known compatibility gaps on some devices/Android versions
    // (showing up as "no provider dependencies found" or Google error
    // code 10 / DEVELOPER_ERROR even with correct SHA fingerprints and
    // google-services.json). Forcing the older, more broadly compatible
    // GoogleSignInClient path here to rule that out.
    const result = await FirebaseAuthentication.signInWithGoogle({
        useCredentialManager: false,
    });
    const idToken = result.credential?.idToken;
    if (!idToken) {
        throw new Error('Google 登入未取得有效憑證,請重試。');
    }
    // Mirror the native sign-in into the Web SDK's auth instance so every
    // existing Firestore call (which reads `auth.currentUser`) sees the
    // same signed-in user.
    const credential = GoogleAuthProvider.credential(idToken);
    const webResult = await signInWithCredential(auth, credential);
    const user = webResult.user;
    return {
        uid: user.uid,
        displayNameHint: user.displayName || '',
        email: user.email,
    };
}

// Returns the identity directly when sign-in completes within this same
// page/app session (native path, or web popup path — the common cases).
// Returns null only when the web popup path had to fall back to a
// full-page redirect — in that case the browser is already navigating
// away; consumeGoogleRedirectResult() picks up the result after it returns.
export async function signInWithGoogle(): Promise<GoogleIdentity | null> {
    if (isCapacitorNative()) {
        return signInNative();
    }
    try {
        const result = await signInWithPopup(auth, googleProvider);
        const user = result.user;
        return {
            uid: user.uid,
            displayNameHint: user.displayName || '',
            email: user.email,
        };
    } catch (err: any) {
        const code = err?.code as string | undefined;
        if (code && POPUP_FALLBACK_ERROR_CODES.has(code)) {
            await signInWithRedirect(auth, googleProvider);
            return null; // page is navigating away
        }
        throw err;
    }
}

// Call once on app startup (before rendering depends on auth state) to
// finish a pending redirect sign-in, if the page just returned from Google.
// Returns the identity if a redirect sign-in just completed, or null if
// this load wasn't a return from a redirect. Native sign-in never goes
// through this path (it resolves directly in signInWithGoogle above).
export async function consumeGoogleRedirectResult(): Promise<GoogleIdentity | null> {
    const result = await getRedirectResult(auth);
    if (!result) return null;
    const user = result.user;
    return {
        uid: user.uid,
        displayNameHint: user.displayName || '',
        email: user.email,
    };
}

export async function signOutGoogle(): Promise<void> {
    if (isCapacitorNative()) {
        try {
            const { FirebaseAuthentication } = await import('@capacitor-firebase/authentication');
            await FirebaseAuthentication.signOut();
        } catch {
            // best-effort — still sign out of the web SDK below
        }
    }
    await signOut(auth);
    // Re-establish an anonymous session so chatter features keep working.
    await signInAnonymously(auth);
}

export function isGoogleSignedIn(): boolean {
    return currentGoogleUser !== null;
}
