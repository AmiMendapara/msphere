import admin from "firebase-admin";

if (!admin.apps.length) {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (raw) {
    try {
      const cleaned = raw.trim().replace(/^['"]|['"]$/g, "");
      const serviceAccount = JSON.parse(cleaned);
      if (serviceAccount.private_key) {
        serviceAccount.private_key = serviceAccount.private_key.replace(/\\n/g, "\n");
      }
      admin.initializeApp({
        credential: admin.credential.cert(serviceAccount),
      });
    } catch (initErr) {
      console.error("Firebase Admin Init Error:", initErr);
    }
  }
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    if (!admin.apps.length) {
      return res.status(500).json({
        error: "Server config error: FIREBASE_SERVICE_ACCOUNT is missing or invalid JSON on Vercel.",
      });
    }

    const body = typeof req.body === "string" ? JSON.parse(req.body) : req.body || {};
    const { email, username, newPassword } = body;

    if (!email || !newPassword) {
      return res.status(400).json({ error: "Please enter email and new password." });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({ error: "Password must be at least 6 characters." });
    }

    const cleanEmail = email.trim().toLowerCase();

    let userRecord;
    try {
      userRecord = await admin.auth().getUserByEmail(cleanEmail);
    } catch (e) {
      return res.status(404).json({ error: "No account found with this email." });
    }

    if (username && username.trim() !== "") {
      const db = admin.firestore();
      const userSnap = await db.collection("users").doc(userRecord.uid).get();
      if (userSnap.exists) {
        const storedUsername = (userSnap.data().username || "").trim().toLowerCase();
        if (storedUsername && storedUsername !== username.trim().toLowerCase()) {
          return res.status(401).json({ error: "Username does not match this email." });
        }
      }
    }

    await admin.auth().updateUser(userRecord.uid, {
      password: newPassword,
    });

    return res.status(200).json({ success: true, message: "Password updated successfully!" });
  } catch (err) {
    console.error("Reset password error:", err);
    return res.status(500).json({ error: err.message || "Failed to reset password." });
  }
}
