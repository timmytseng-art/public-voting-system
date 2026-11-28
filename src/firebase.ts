// Firebase initialization — fill in your own project config below.
// Get these values from Firebase Console > Project Settings > General > Your apps > Web app
import { initializeApp } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';
import { getAuth, signInAnonymously, onAuthStateChanged } from 'firebase/auth';

const firebaseConfig = {
    apiKey: 'YOUR_API_KEY',
    authDomain: 'YOUR_PROJECT_ID.firebaseapp.com',
    projectId: 'YOUR_PROJECT_ID',
    storageBucket: 'YOUR_PROJECT_ID.appspot.com',
    messagingSenderId: 'YOUR_SENDER_ID',
    appId: 'YOUR_APP_ID',
};

export const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
export const auth = getAuth(app);

// Ensure every visitor has a Firebase anonymous auth session before any
// Firestore read/write — needed so security rules can check request.auth.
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
