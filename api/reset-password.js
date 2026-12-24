import crypto from "crypto";

function base64url(input) {
  return Buffer.from(input)
    .toString("base64")
    .replace(/=/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");
}

async function getGoogleAccessToken(serviceAccount) {
  const now = Math.floor(Date.now() / 1000);
  const header = { alg: "RS256", typ: "JWT" };
  const payload = {
    iss: serviceAccount.client_email,
    scope: "https://www.googleapis.com/auth/identitytoolkit https://www.googleapis.com/auth/datastore",
    aud: "https://oauth2.googleapis.com/token",
    iat: now,
    exp: now + 3600,
  };

  const unsignedToken = `${base64url(JSON.stringify(header))}.${base64url(JSON.stringify(payload))}`;
  const signer = crypto.createSign("RSA-SHA256");
  signer.update(unsignedToken);
  signer.end();
  const signature = signer.sign(serviceAccount.private_key);
  const jwt = `${unsignedToken}.${base64url(signature)}`;

  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: jwt,
    }),
  });

  const tokenData = await tokenRes.json();
  if (!tokenRes.ok || !tokenData.access_token) {
    throw new Error(tokenData.error_description || tokenData.error || "Failed to authenticate service account");
  }
  return tokenData.access_token;
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const rawEnv = process.env.FIREBASE_SERVICE_ACCOUNT;
    if (!rawEnv) {
      return res.status(500).json({ error: "FIREBASE_SERVICE_ACCOUNT is missing in Vercel Environment Variables." });
    }

    let serviceAccount;
    try {
      let cleaned = rawEnv.trim();
      const firstBrace = cleaned.indexOf("{");
      const lastBrace = cleaned.lastIndexOf("}");
      if (firstBrace !== -1 && lastBrace !== -1) {
        cleaned = cleaned.slice(firstBrace, lastBrace + 1);
      }
      serviceAccount = JSON.parse(cleaned);
      if (serviceAccount.private_key) {
        serviceAccount.private_key = serviceAccount.private_key.replace(/\\n/g, "\n");
      }
    } catch (parseErr) {
      return res.status(500).json({ error: "Invalid JSON format in FIREBASE_SERVICE_ACCOUNT: " + parseErr.message });
    }

    const { email, username, newPassword } = req.body || {};

    if (!email || !newPassword) {
      return res.status(400).json({ error: "Please enter email and new password." });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({ error: "Password must be at least 6 characters." });
    }

    const cleanEmail = email.trim().toLowerCase();
    const cleanUsername = username ? username.trim().toLowerCase() : "";

    const accessToken = await getGoogleAccessToken(serviceAccount);
    const projectId = serviceAccount.project_id;

    // 1. Lookup user in Firebase Auth via Identity Toolkit REST API
    const lookupRes = await fetch(
      `https://identitytoolkit.googleapis.com/v1/projects/${projectId}/accounts:lookup`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ email: [cleanEmail] }),
      }
    );

    const lookupData = await lookupRes.json();
    const userRecord = lookupData.users?.[0];

    if (!userRecord || !userRecord.localId) {
      return res.status(404).json({ error: "No account found with this email." });
    }

    // 2. If username is provided, verify it against Firestore user document
    if (cleanUsername) {
      const docRes = await fetch(
        `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/users/${userRecord.localId}`,
        {
          headers: { Authorization: `Bearer ${accessToken}` },
        }
      );

      if (docRes.ok) {
        const docData = await docRes.json();
        const storedUsername = (docData.fields?.username?.stringValue || "").trim().toLowerCase();
        if (storedUsername && storedUsername !== cleanUsername) {
          return res.status(400).json({ error: "Username does not match this email." });
        }
      }
    }

    // 3. Update password in Firebase Auth via Identity Toolkit REST API
    const updateRes = await fetch(
      `https://identitytoolkit.googleapis.com/v1/projects/${projectId}/accounts:update`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          localId: userRecord.localId,
          password: newPassword,
        }),
      }
    );

    const updateData = await updateRes.json();
    if (!updateRes.ok) {
      return res.status(500).json({ error: updateData.error?.message || "Failed to update password." });
    }

    return res.status(200).json({ success: true, message: "Password updated successfully!" });
  } catch (err) {
    console.error("Password reset error:", err);
    return res.status(500).json({ error: err.message || "Failed to reset password." });
  }
}
