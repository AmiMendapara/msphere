import crypto from "crypto";

function base64url(input) {
  return Buffer.from(input)
    .toString("base64")
    .replace(/=/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");
}

async function getAccessToken(serviceAccount) {
  const now = Math.floor(Date.now() / 1000);
  const header = { alg: "RS256", typ: "JWT" };
  const payload = {
    iss: serviceAccount.client_email,
    sub: serviceAccount.client_email,
    aud: "https://oauth2.googleapis.com/token",
    iat: now,
    exp: now + 3600,
    scope: "https://www.googleapis.com/auth/identitytoolkit https://www.googleapis.com/auth/datastore",
  };

  const unsignedToken = `${base64url(JSON.stringify(header))}.${base64url(JSON.stringify(payload))}`;
  const privateKey = serviceAccount.private_key.replace(/\\n/g, "\n");

  const sign = crypto.createSign("RSA-SHA256");
  sign.update(unsignedToken);
  sign.end();
  const signature = sign.sign(privateKey);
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
    throw new Error(tokenData.error_description || tokenData.error || "Failed to authenticate with Google.");
  }
  return tokenData.access_token;
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const { email, username, newPassword } = req.body || {};

    if (!email || !newPassword) {
      return res.status(400).json({ error: "Email and new password are required." });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({ error: "Password must be at least 6 characters long." });
    }

    const rawSa = process.env.FIREBASE_SERVICE_ACCOUNT;
    if (!rawSa) {
      return res.status(500).json({ error: "FIREBASE_SERVICE_ACCOUNT is missing in Vercel Environment Variables." });
    }

    let serviceAccount;
    try {
      const cleaned = rawSa.trim();
      serviceAccount = JSON.parse(cleaned);
    } catch (e) {
      return res.status(500).json({ error: "Invalid JSON format in FIREBASE_SERVICE_ACCOUNT: " + e.message });
    }

    const accessToken = await getAccessToken(serviceAccount);
    const projectId = serviceAccount.project_id;
    const cleanEmail = email.trim().toLowerCase();

    // 1. Lookup user by email using Firebase Identity Toolkit REST API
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
    if (!lookupRes.ok || !lookupData.users || lookupData.users.length === 0) {
      return res.status(404).json({ error: "No account found with this email address." });
    }

    const userRecord = lookupData.users[0];
    const uid = userRecord.localId;

    // 2. Optional username check against Firestore users collection
    if (username && username.trim()) {
      const docRes = await fetch(
        `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/users/${uid}`,
        {
          headers: { Authorization: `Bearer ${accessToken}` },
        }
      );

      if (docRes.ok) {
        const docData = await docRes.json();
        const storedUsername = (docData.fields?.username?.stringValue || "").toLowerCase();
        if (storedUsername && storedUsername !== username.trim().toLowerCase()) {
          return res.status(400).json({ error: "Username does not match this email address." });
        }
      }
    }

    // 3. Update user password directly via Firebase Identity Toolkit REST API
    const updateRes = await fetch(
      `https://identitytoolkit.googleapis.com/v1/projects/${projectId}/accounts:update`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          localId: uid,
          password: newPassword,
        }),
      }
    );

    const updateData = await updateRes.json();
    if (!updateRes.ok) {
      return res.status(400).json({
        error: updateData.error?.message || "Failed to update password.",
      });
    }

    return res.status(200).json({ success: true, message: "Password updated successfully!" });
  } catch (error) {
    console.error("Password reset error:", error);
    return res.status(500).json({ error: error.message || "Internal server error." });
  }
}
