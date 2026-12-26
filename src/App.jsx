import { Navigate, Route, Routes } from "react-router-dom";
import HomePage from "./pages/HomePage/HomePage";
import AuthPage from "./pages/AuthPage/AuthPage";
import PageLayout from "./Layouts/PageLayout/PageLayout";
import ProfilePage from "./pages/ProfilePage/ProfilePage";
import ChatPage from "./pages/ChatPage/ChatPage";
import ReelsPage from "./pages/ReelsPage/ReelsPage";
import SettingsPage, { APP_THEMES } from "./pages/SettingsPage/SettingsPage";
import { useAuthState } from "react-firebase-hooks/auth";
import { auth, firestore } from "./firebase/firebase";
import { useEffect, useState } from "react";
import { doc, updateDoc } from "firebase/firestore";
import useAuthStore from "./store/authStore";

function App() {
	const [authUser] = useAuthState(auth);
	const storeUser = useAuthStore((state) => state.user);
	const [themeId, setThemeId] = useState(
		() => storeUser?.appTheme || localStorage.getItem("msphere-theme") || "amoled"
	);

	useEffect(() => {
		if (storeUser?.appTheme) {
			setThemeId(storeUser.appTheme);
			localStorage.setItem("msphere-theme", storeUser.appTheme);
		}
	}, [storeUser?.appTheme]);

	useEffect(() => {
		const onThemeEvent = (e) => setThemeId(e.detail);
		window.addEventListener("msphere-theme-change", onThemeEvent);
		return () => window.removeEventListener("msphere-theme-change", onThemeEvent);
	}, []);

	useEffect(() => {
		const selected = APP_THEMES.find((t) => t.id === themeId) || APP_THEMES[0];
		document.body.style.backgroundColor = selected.bg;
		document.body.style.color = selected.id === "light" ? "#1A202C" : "rgba(255, 255, 255, 0.92)";
	}, [themeId]);

	useEffect(() => {
		const uid = authUser?.uid || storeUser?.uid;
		if (!uid) return;

		const userRef = doc(firestore, "users", uid);
		const updateOnline = () => {
			updateDoc(userRef, { lastActive: Date.now() }).catch(() => {});
		};

		updateOnline();
		const interval = setInterval(updateOnline, 30000);

		const handleVisibility = () => {
			if (document.visibilityState === "visible") updateOnline();
		};
		document.addEventListener("visibilitychange", handleVisibility);

		return () => {
			clearInterval(interval);
			document.removeEventListener("visibilitychange", handleVisibility);
		};
	}, [authUser?.uid, storeUser?.uid]);

	return (
		<PageLayout>
			<Routes>
				<Route path='/' element={authUser ? <HomePage /> : <Navigate to='/auth' />} />
				<Route path='/auth' element={!authUser ? <AuthPage /> : <Navigate to='/' />} />
				<Route path='/reels' element={authUser ? <ReelsPage /> : <Navigate to='/auth' />} />
				<Route path='/messages' element={authUser ? <ChatPage /> : <Navigate to='/auth' />} />
				<Route path='/settings' element={authUser ? <SettingsPage /> : <Navigate to='/auth' />} />
				<Route path='/:username' element={<ProfilePage />} />
			</Routes>
		</PageLayout>
	);
}

export default App;
