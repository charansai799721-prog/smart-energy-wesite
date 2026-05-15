import { initializeApp } from "firebase/app";
import { getDatabase } from "firebase/database";
import { getAuth } from "firebase/auth";

const firebaseConfig = {
  apiKey: "AIzaSyCp8BgEOatoFdZkderwZwgEramC-xEsTuk",
  authDomain: "smart-home-energy-120a6.firebaseapp.com",
  databaseURL: "https://smart-home-energy-120a6-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "smart-home-energy-120a6",
  storageBucket: "smart-home-energy-120a6.firebasestorage.app",
  messagingSenderId: "965487309405",
  appId: "1:965487309405:web:ed55d7b0f715e144ac53b4",
  measurementId: "G-E6SNLCP412"
};

const app = initializeApp(firebaseConfig);

const db = getDatabase(app);
const auth = getAuth(app);

export { db, auth };