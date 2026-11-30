// Firebase initialization — configured for the public-voting-system project.
import { initializeApp } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';
import {
    getAuth,
    signInAnonymously,
    onAuthStateChanged,
    GoogleAuthProvider,
    signInWithRedirect,
    getRedirectResult,
    signOut,
    type User,
} from 'firebase/auth';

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
// Uses a full-page redirect (signInWithRedirect) instead of a popup.
// Popups rely on sessionStorage/cross-window messaging that mobile browsers
// (especially with tracking protection or storage partitioning) frequently
// break, producing "missing initial state" errors. Redirect sign-in is
// Firebase's recommended approach for mobile web and works consistently
// across desktop and mobile.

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

// Kicks off the redirect — the browser navigates away to Google's sign-in
// page and back, so this never resolves with a result in the same page
// load. Call consumeGoogleRedirectResult() on app startup to pick up the
// result after the browser returns.
export async function signInWithGoogle(): Promise<void> {
    await signInWithRedirect(auth, googleProvider);
}

// Call once on app startup (before rendering depends on auth state) to
// finish a pending redirect sign-in, if the page just returned from Google.
// Returns the identity if a redirect sign-in just completed, or null if
// this load wasn't a return from a redirect.
export async function consumeGoogleRedirectResult(): Promise<GoogleIdentity | null> {
    try {
        const result = await getRedirectResult(auth);
        if (!result) return null;
        const user = result.user;
        return {
            uid: user.uid,
            displayNameHint: user.displayName || '',
            email: user.email,
        };
    } catch (err) {
        console.error('Google redirect sign-in failed', err);
        return null;
    }
}

export async function signOutGoogle(): Promise<void> {
    await signOut(auth);
    // Re-establish an anonymous session so chatter features keep working.
    await signInAnonymously(auth);
}

export function isGoogleSignedIn(): boolean {
    return currentGoogleUser !== null;
}
