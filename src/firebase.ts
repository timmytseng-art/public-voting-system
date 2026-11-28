// Firebase initialization — configured for the public-voting-system project.
import { initializeApp } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';
import {
    getAuth,
    signInAnonymously,
    onAuthStateChanged,
    GoogleAuthProvider,
    signInWithRedirect,
    signInWithPopup,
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
// Strategy: try signInWithPopup first (resolves immediately, no page
// reload, works reliably on desktop browsers). If the popup is blocked or
// fails for a reason consistent with a restrictive mobile/webview
// environment, fall back to signInWithRedirect (Firebase's recommended
// approach for mobile web, but requires a page reload + consuming the
// result on the next load via consumeGoogleRedirectResult).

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

// Returns the identity directly when the popup path succeeds (the common
// case). Returns null when it instead had to fall back to a full-page
// redirect — in that case the browser is already navigating away, so the
// caller should just show a loading state; consumeGoogleRedirectResult()
// picks up the result after the browser returns.
export async function signInWithGoogle(): Promise<GoogleIdentity | null> {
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
// this load wasn't a return from a redirect.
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
    await signOut(auth);
    // Re-establish an anonymous session so chatter features keep working.
    await signInAnonymously(auth);
}

export function isGoogleSignedIn(): boolean {
    return currentGoogleUser !== null;
}
