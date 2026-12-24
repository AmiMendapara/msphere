import admin from "firebase-admin";

if (!admin.apps.length) {
  try {
    let raw = process.env.FIREBASE_SERVICE_ACCOUNT || "";
    raw = raw.trim();
    if ((raw.startsWith("'") && raw.endsWith("'")) || (raw.startsWith('"') && raw.endsWith('"'))) {
      raw = raw.slice(1, -1);
    }
    const serviceAccount = JSON.parse(raw);
    if (serviceAccount.private_key) {
      serviceAccount.private_key = serviceAccount.private_key.replace(/\\n/g, "\n");
    }
    admin.initializeApp({
      credential: admin.credential.cert(serviceAccount),
    });
  } catch (err) {
    console.error("Firebase Admin Init Error:", err.message);
  }
}

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }

  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    if (!admin.apps.length) {
      return res.status(500).json({ error: "Firebase Admin not initialized. Check FIREBASE_SERVICE_ACCOUNT in Vercel." });
    }

    const { email, username, newPassword } = req.body || {};

    if (!email || !newPassword) {
      return res.status(400).json({ error: "Email and New Password are required." });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({ error: "Password must be at least 6 characters long." });
    }

    const cleanEmail = email.trim().toLowerCase();

    let userRecord;
    try {
      userRecord = await admin.auth().getUserByEmail(cleanEmail);
    } catch (authErr) {
      return res.status(404).json({ error: "No account found with this email address." });
    }

    if (username && username.trim()) {
      const db = admin.firestore();
      const userDoc = await db.collection("users").doc(userRecord.uid).get();
      if (userDoc.exists) {
        const dbUsername = (userDoc.data()?.username || "").trim().toLowerCase();
        if (dbUsername && dbUsername !== username.trim().toLowerCase()) {
          return res.status(400).json({ error: "Username does not match this email. Leave Username blank if forgotten." });
        }
      }
    }

    await admin.auth().updateUser(userRecord.uid, {
      password: newPassword,
    });

    return res.status(200).json({ success: true, message: "Password updated successfully!" });
  } catch (error) {
    console.error("Reset Password Error:", error);
    return res.status(500).json({ error: error.message || "Failed to reset password." });
  }
}
