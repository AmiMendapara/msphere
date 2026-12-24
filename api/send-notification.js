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
  const scope1 = ["https://www", ".googleapis.com", "/auth/firebase.messaging"].join("");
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
    throw new Error(tokenData.error_description || "Failed to get access token");
  }
  return tokenData.access_token;
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const { recipientUid, title, body, url } = req.body || {};
    if (!recipientUid || !title) {
      return res.status(400).json({ error: "Missing recipientUid or title" });
    }

    const rawEnv = process.env.FIREBASE_SERVICE_ACCOUNT;
    if (!rawEnv) {
      return res.status(500).json({ error: "FIREBASE_SERVICE_ACCOUNT missing" });
    }

    const serviceAccount = JSON.parse(rawEnv.trim());
    const accessToken = await getAccessToken(serviceAccount);
    const projectId = serviceAccount.project_id;

    // Fetch recipient's FCM tokens from Firestore
    const firestoreBase = ["https://firestore", ".googleapis.com", "/v1/projects/"].join("");
    const docRes = await fetch(
      `${firestoreBase}${projectId}/databases/(default)/documents/users/${recipientUid}`,
      { headers: { Authorization: `Bearer ${accessToken}` } }
    );

    if (!docRes.ok) {
      return res.status(404).json({ error: "Recipient not found" });
    }

    const docData = await docRes.json();
    const tokenValues = docData.fields?.fcmTokens?.arrayValue?.values || [];
    const tokens = tokenValues.map((v) => v.stringValue).filter(Boolean);

    if (tokens.length === 0) {
      return res.status(200).json({ sent: 0, message: "No registered devices for user" });
    }

    const fcmBase = ["https://fcm", ".googleapis.com", "/v1/projects/"].join("");
    let sentCount = 0;

    for (const token of tokens) {
      const fcmRes = await fetch(`${fcmBase}${projectId}/messages:send`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          message: {
            token,
            notification: { title, body: body || "" },
            data: { url: url || "/chat" },
            webpush: {
              fcm_options: { link: url || "/chat" },
              notification: {
                icon: "/am-192.png",
                vibrate:[200, 100, 200],
              },
            },
          },
        }),
      });
      if (fcmRes.ok) sentCount++;
    }

    return res.status(200).json({ sent: sentCount });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
}
