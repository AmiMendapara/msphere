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
  const oauthUrl = ["https://oauth2", ".googleapis.com", "/token"].join("");
  const scope1 = ["https://www", ".googleapis.com", "/auth/identitytoolkit"].join("");
  const scope2 = ["https://www", ".googleapis.com", "/auth/datastore"].join("");

  const claim = {
    iss: serviceAccount.client_email,
    scope: `${scope1} ${scope2}`,
    aud: oauthUrl,
    exp: now + 3600,
    iat: now,
  };

  const unsigned = `${base64url(JSON.stringify(header))}.${base64url(JSON.stringify(claim))}`;
  const sign = crypto.createSign("RSA-SHA256");
  sign.update(unsigned);
  const privateKey = serviceAccount.private_key.replace(/\\n/g, "\n");
  const signature = sign
    .sign(privateKey, "base64")
    .replace(/=/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");

  const jwt = `${unsigned}.${signature}`;

  const tokenRes = await fetch(oauthUrl, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: jwt,
    }),
  });

  const tokenData = await tokenRes.json();
  if (!tokenRes.ok || !tokenData.access_token) {
    throw new Error(tokenData.error_description || tokenData.error || "Failed to get Google access token");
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
      return res.status(400).json({ error: "Password must be at least 6 characters." });
    }

    const rawEnv = process.env.FIREBASE_SERVICE_ACCOUNT;
    if (!rawEnv) {
      return res.status(500).json({ error: "FIREBASE_SERVICE_ACCOUNT is missing in Vercel." });
    }

    let serviceAccount;
    try {
      serviceAccount = JSON.parse(rawEnv.trim());
    } catch (e) {
      return res.status(500).json({ error: "Invalid JSON in FIREBASE_SERVICE_ACCOUNT: " + e.message });
    }

    const accessToken = await getAccessToken(serviceAccount);
    const projectId = serviceAccount.project_id;
    const cleanEmail = email.trim().toLowerCase();
    const idToolkitBase = ["https://identitytoolkit", ".googleapis.com", "/v1/projects/"].join("");

    const lookupRes = await fetch(
      `${idToolkitBase}${projectId}/accounts:lookup`,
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
      return res.status(404).json({ error: "No account found with this email address." });
    }

    if (username && username.trim()) {
      const firestoreBase = ["https://firestore", ".googleapis.com", "/v1/projects/"].join("");
      const docRes = await fetch(
        `${firestoreBase}${projectId}/databases/(default)/documents/users/${userRecord.localId}`,
        {
          headers: { Authorization: `Bearer ${accessToken}` },
        }
      );
      if (docRes.ok) {
        const docData = await docRes.json();
        const savedUsername = docData.fields?.username?.stringValue || "";
        if (savedUsername && savedUsername.toLowerCase() !== username.trim().toLowerCase()) {
          return res.status(400).json({ error: "Username does not match this email." });
        }
      }
    }

    const updateRes = await fetch(
      `${idToolkitBase}${projectId}/accounts:update`,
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

    return res.status(200).json({ message: "Password updated successfully!" });
  } catch (err) {
    return res.status(500).json({ error: err.message || "Unexpected server error." });
  }
}
