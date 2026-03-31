import { initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut } from "firebase/auth";
import { addDoc, collection, getDocs, getFirestore, orderBy, query, serverTimestamp, where } from "firebase/firestore";

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

function hasFirebaseConfig() {
  return Boolean(
    firebaseConfig.apiKey &&
      firebaseConfig.authDomain &&
      firebaseConfig.projectId &&
      firebaseConfig.appId,
  );
}

let app;
let auth;
let db;

export function isFirebaseReady() {
  return hasFirebaseConfig();
}

export function getFirebaseAuth() {
  if (!hasFirebaseConfig()) {
    throw new Error("Firebase ayarları eksik. .env.local dosyasını doldurun.");
  }
  if (!auth) {
    app = app || initializeApp(firebaseConfig);
    auth = getAuth(app);
  }
  return auth;
}

export function getFirebaseDb() {
  if (!hasFirebaseConfig()) {
    throw new Error("Firebase ayarları eksik. .env.local dosyasını doldurun.");
  }
  if (!db) {
    app = app || initializeApp(firebaseConfig);
    db = getFirestore(app);
  }
  return db;
}

export async function signInWithGoogle() {
  const provider = new GoogleAuthProvider();
  const authInstance = getFirebaseAuth();
  const cred = await signInWithPopup(authInstance, provider);
  return cred.user;
}

export async function signOutUser() {
  const authInstance = getFirebaseAuth();
  await signOut(authInstance);
}

export async function saveQuizToHistory({ uid, notes, summary, questions, answers, score, settings, sourceType }) {
  const dbInstance = getFirebaseDb();
  await addDoc(collection(dbInstance, "quizHistory"), {
    uid,
    notesPreview: String(notes).slice(0, 240),
    notesContent: String(notes).slice(0, 12000),
    summary: String(summary || "").slice(0, 3000),
    questions,
    answers,
    score,
    settings: settings ?? null,
    sourceType: sourceType || "text",
    createdAt: serverTimestamp(),
  });
}

export async function getQuizHistory(uid) {
  const dbInstance = getFirebaseDb();
  const q = query(collection(dbInstance, "quizHistory"), where("uid", "==", uid), orderBy("createdAt", "desc"));
  const snapshot = await getDocs(q);
  return snapshot.docs.map((doc) => ({
    id: doc.id,
    ...doc.data(),
  }));
}
