import admin from "firebase-admin";

function initFirebaseAdmin() {
  if (admin.apps.length) return admin.app();

  const rawEnv = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (!rawEnv) {
    throw new Error("FIREBASE_SERVICE_ACCOUNT environment variable is missing on Vercel.");
  }

  let serviceAccount;
  try {
    serviceAccount = JSON.parse(rawEnv.trim());
  } catch (err) {
    const cleaned = rawEnv.trim().replace(/\r?\n/g, "\\n");
    serviceAccount = JSON.parse(cleaned);
  }

  if (serviceAccount.private_key && typeof serviceAccount.private_key === "string") {
    serviceAccount.private_key = serviceAccount.private_key.replace(/\\n/g, "\n");
  }

  return admin.initializeApp({
    credential: admin.credential.cert(serviceAccount),
  });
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
    initFirebaseAdmin();
    const body = typeof req.body === "string" ? JSON.parse(req.body) : req.body || {};
    const { email, username, newPassword } = body;

    if (!email || !username || !newPassword) {
      return res.status(400).json({ error: "Email, username, and new password are required." });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({ error: "New password must be at least 6 characters." });
    }

    const cleanEmail = email.trim().toLowerCase();
    const cleanUsername = username.trim().toLowerCase();

    const db = admin.firestore();
    const usersSnap = await db.collection("users").where("email", "==", cleanEmail).get();

    let matchedDoc = null;
    usersSnap.forEach((doc) => {
      const data = doc.data();
      if ((data.username || "").trim().toLowerCase() === cleanUsername) {
        matchedDoc = { id: doc.id, ...data };
      }
    });

    if (!matchedDoc) {
      return res.status(404).json({ error: "Account email and username do not match." });
    }

    const authUser = await admin.auth().getUserByEmail(cleanEmail);
    await admin.auth().updateUser(authUser.uid, {
      password: newPassword,
    });

    return res.status(200).json({
      success: true,
      message: "Password updated successfully! You can now log in with your new password.",
    });
  } catch (error) {
    console.error("Reset password error:", error);
    return res.status(500).json({
      error: error.message || "Failed to reset password on server.",
    });
  }
}
