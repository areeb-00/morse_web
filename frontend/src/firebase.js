// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider } from "firebase/auth";

// TODO: Replace with your app's Firebase project configuration
const firebaseConfig = {
  apiKey: "AIzaSyCwyYb4OoX1u2pDdQK8pOOg7uAWPg_v_KY",
  authDomain: "morse-475df.firebaseapp.com",
  projectId: "morse-475df",
  storageBucket: "morse-475df.firebasestorage.app",
  messagingSenderId: "203407241568",
  appId: "1:203407241568:web:6b6ca84ab633f7dbca2e05",
  measurementId: "G-EN95B3Q9S0"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);

export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

