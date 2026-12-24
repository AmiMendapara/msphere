import { initializeApp } from "firebase/app";
import { getAuth, signOut } from "firebase/auth";
import { arrayUnion, doc, getDoc, getFirestore, updateDoc } from "firebase/firestore";
import { getStorage } from "firebase/storage";
import { getMessaging, getToken, isSupported, onMessage } from "firebase/messaging";

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID,
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const firestore = getFirestore(app);
const storage = getStorage(app);

const VAPID_KEY = "BE1HRP3vllY5pPlrmB8szlxx3ctIFMxTdJU1kaK3UY5SIxg9WLWwieB8ct7ptHmV136XhAiuu6LKEEbtgswXCIQ";

export const registerPushNotifications = async (uid) => {
  if (!uid || typeof window === "undefined" || !("Notification" in window)) return;
  try {
    const supported = await isSupported();
    if (!supported) return;

    const permission = await Notification.requestPermission();
    if (permission !== "granted") return;

    const registration = await navigator.serviceWorker.register("/firebase-messaging-sw.js");
    await registration.update();

    const messaging = getMessaging(app);
    const token = await getToken(messaging, {
      vapidKey: VAPID_KEY,
      serviceWorkerRegistration: registration,
    });

    if (token) {
      await updateDoc(doc(firestore, "users", uid), {
        fcmTokens: arrayUnion(token),
      });
    }

    onMessage(messaging, (payload) => {
      const title = payload.notification?.title || "MSphere";
      const body = payload.notification?.body || "";
      registration.showNotification(title, {
        body,
        icon: "/am-192.png",
        data: { url: "/chat" },
      });
    });
  } catch (err) {
    console.error("Push registration error:", err);
  }
};

// category: "messages" | "calls" | "reels" | "activity"
export const sendPushAlert = async ({ recipientUid, title, body, url = "/chat", category = "messages" }) => {
  if (!recipientUid) return;
  try {
    const userSnap = await getDoc(doc(firestore, "users", recipientUid));
    if (userSnap.exists()) {
      const prefs = userSnap.data().notifPrefs || {};
      if (prefs[category] === false) {
        return; // User turned OFF this notification category
      }
    }

    await fetch("/api/send-notification", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ recipientUid, title, body, url }),
    });
  } catch (e) {}
};

export { app, auth, firestore, storage };

export const useSignOut = (auth) => {
  const handleSignOut = async () => {
    try {
      await signOut(auth);
    } catch (error) {
      console.error("Error signing out:", error);
    }
  };

  return [handleSignOut];
};
