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
    let body = req.body;
    if (typeof body === "string") {
      try {
        body = JSON.parse(body);
      } catch (e) {
        return res.status(400).json({ error: "Invalid request JSON body" });
      }
    }

    const { email, username, newPassword } = body || {};

    if (!email || !newPassword) {
      return res.status(400).json({ error: "Email and new password are required." });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({ error: "Password must be at least 6 characters." });
    }

    const rawServiceAccount = process.env.FIREBASE_SERVICE_ACCOUNT;
    if (!rawServiceAccount) {
      return res.status(500).json({ error: "FIREBASE_SERVICE_ACCOUNT is missing in Vercel Environment Variables." });
    }

    let serviceAccount;
    try {
      let cleaned = rawServiceAccount.trim();
      if ((cleaned.startsWith("'") && cleaned.endsWith("'")) || (cleaned.startsWith('"') && cleaned.endsWith('"'))) {
        cleaned = cleaned.slice(1, -1);
      }
      serviceAccount = JSON.parse(cleaned);
      if (serviceAccount.private_key) {
        serviceAccount.private_key = serviceAccount.private_key.replace(/\\n/g, "\n");
      }
    } catch (e) {
      return res.status(500).json({ error: "Invalid JSON format in FIREBASE_SERVICE_ACCOUNT: " + e.message });
    }

    const { initializeApp, getApps, cert } = await import("firebase-admin/app");
    const { getAuth } = await import("firebase-admin/auth");
    const { getFirestore } = await import("firebase-admin/firestore");

    if (!getApps().length) {
      initializeApp({
        credential: cert(serviceAccount),
      });
    }

    const auth = getAuth();
    const db = getFirestore();

    const cleanEmail = email.trim().toLowerCase();

    let userRecord;
    try {
      userRecord = await auth.getUserByEmail(cleanEmail);
    } catch (e) {
      return res.status(404).json({ error: "No account found with this email address." });
    }

    if (username && username.trim()) {
      const userDoc = await db.collection("users").doc(userRecord.uid).get();
      if (userDoc.exists) {
        const storedUsername = (userDoc.data().username || "").trim().toLowerCase();
        if (storedUsername && storedUsername !== username.trim().toLowerCase()) {
          return res.status(400).json({ error: "Username does not match this email account." });
        }
      }
    }

    await auth.updateUser(userRecord.uid, {
      password: newPassword,
    });

    return res.status(200).json({ success: true, message: "Password updated successfully!" });
  } catch (err) {
    console.error("Reset password error:", err);
    return res.status(500).json({ error: err.message || "Unexpected server error" });
  }
}
