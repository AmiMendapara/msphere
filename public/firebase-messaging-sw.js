/* eslint-disable no-undef */
const gstaticBase = ["https://www", ".gstatic.com", "/firebasejs/10.10.0/"].join("");
importScripts(`${gstaticBase}firebase-app-compat.js`);
importScripts(`${gstaticBase}firebase-messaging-compat.js`);

firebase.initializeApp({
  apiKey: "AIzaSyAx9somThKSmmA1nwOW0mrH28kH1z8cE1U",
  authDomain: ["insta-clone-3e267", ".firebaseapp.com"].join(""),
  projectId: "insta-clone-3e267",
  storageBucket: ["insta-clone-3e267", ".appspot.com"].join(""),
  messagingSenderId: "418958997416",
  appId: "1:418958997416:web:a55f177e592dae646e0f9d",
});

const messaging = firebase.messaging();

messaging.onBackgroundMessage((payload) => {
  const title = payload.notification?.title || "MSphere";
  const options = {
    body: payload.notification?.body || "New notification",
    icon: "/am-192.png",
    badge: "/am-192.png",
    vibrate: [200, 100, 200],
    data: { url: "/chat" },
  };
  self.registration.showNotification(title, options);
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetUrl = new URL("/chat", self.location.origin).href;
  event.waitUntil(
    clients.matchAll({ type: "window", includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if (client.url.startsWith(self.location.origin) && "focus" in client) {
          client.navigate(targetUrl);
          return client.focus();
        }
      }
      if (clients.openWindow) return clients.openWindow(targetUrl);
    })
  );
});
