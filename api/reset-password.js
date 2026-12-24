import admin from "firebase-admin";

if (!admin.apps.length) {
	const serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT || "{}");
	admin.initializeApp({
		credential: admin.credential.cert(serviceAccount),
	});
}

export default async function handler(req, res) {
	if (req.method !== "POST") {
		return res.status(405).json({ error: "Method not allowed" });
	}

	const { email, username, newPassword } = req.body || {};

	if (!email || !username || !newPassword) {
		return res.status(400).json({ error: "Please fill all fields." });
	}

	if (newPassword.length < 6) {
		return res.status(400).json({ error: "Password must be at least 6 characters." });
	}

	try {
		const cleanEmail = email.trim().toLowerCase();
		const cleanUsername = username.trim().toLowerCase();

		const userRecord = await admin.auth().getUserByEmail(cleanEmail);
		const db = admin.firestore();
		const userDoc = await db.collection("users").doc(userRecord.uid).get();

		if (!userDoc.exists) {
			return res.status(404).json({ error: "User profile not found." });
		}

		const userData = userDoc.data();
		if ((userData.username || "").trim().toLowerCase() !== cleanUsername) {
			return res.status(403).json({ error: "Username does not match this email." });
		}

		await admin.auth().updateUser(userRecord.uid, {
			password: newPassword,
		});

		return res.status(200).json({ message: "Password updated successfully!" });
	} catch (error) {
		if (error.code === "auth/user-not-found") {
			return res.status(404).json({ error: "No account found with this email." });
		}
		return res.status(500).json({ error: error.message || "Failed to reset password." });
	}
}
