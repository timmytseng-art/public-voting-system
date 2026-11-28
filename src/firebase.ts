// Firebase initialization — configured for the public-voting-system project.
import { initializeApp } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';
import {
    getAuth,
    signInAnonymously,
    onAuthStateChanged,
    GoogleAuthProvider,
    signInWithPopup,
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
// A separate, explicit Google sign-in layer on top of the anonymous session.
// We track "is this browser's current user a real Google-linked account"
// via localStorage, since Firebase Auth only keeps ONE current user at a
// time (anonymous OR Google, not both) and signInWithPopup replaces the
// anonymous session with the Google one, preserving the same uid via
// account linking when possible.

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

export async function signInWithGoogle(): Promise<GoogleIdentity> {
    const result = await signInWithPopup(auth, googleProvider);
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
