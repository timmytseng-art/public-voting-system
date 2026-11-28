// Firebase initialization — configured for the public-voting-system project.
import { initializeApp } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';
import { getAuth, signInAnonymously, onAuthStateChanged } from 'firebase/auth';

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
