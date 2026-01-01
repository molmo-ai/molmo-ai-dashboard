import { initializeApp } from "firebase/app";
import { getAnalytics } from "firebase/analytics";
import { getAuth, GoogleAuthProvider } from "firebase/auth";

const firebaseConfig = {
  apiKey: "AIzaSyA75esegh6s3Md6LDlrXRlDGPvn1ioBA2U",
  authDomain: "molmo-ai.firebaseapp.com",
  projectId: "molmo-ai",
  storageBucket: "molmo-ai.firebasestorage.app",
  messagingSenderId: "253585856072",
  appId: "1:253585856072:web:e3e3f3dfea64b5e9b5aa7d",
  measurementId: "G-EVGSWYH4YE"
};

const app = initializeApp(firebaseConfig);
const analytics = typeof window !== 'undefined' ? getAnalytics(app) : null;
const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();

export { app, auth, googleProvider, analytics };
