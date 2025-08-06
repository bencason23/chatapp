// src/firebase.js
import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage'; // ✅ add this line

const firebaseConfig = {
  apiKey: "AIzaSyAjh2I4TMKRxqsHRkxqO8wkFFP3AUMksOM",
  authDomain: "unify-f1ee6.firebaseapp.com",
  projectId: "unify-f1ee6",
  storageBucket: "unify-f1ee6.appspot.com",
  messagingSenderId: "426042696109",
  appId: "1:426042696109:web:aad767b35b69c1e79d4124"
};

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app); // ✅ export it here
