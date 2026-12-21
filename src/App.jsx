import { Navigate, Route, Routes } from "react-router-dom";
import HomePage from "./pages/HomePage/HomePage";
import AuthPage from "./pages/AuthPage/AuthPage";
import PageLayout from "./Layouts/PageLayout/PageLayout";
import ProfilePage from "./pages/ProfilePage/ProfilePage";
import ChatPage from "./pages/ChatPage/ChatPage";
import ReelsPage from "./pages/ReelsPage/ReelsPage";
import { useAuthState } from "react-firebase-hooks/auth";
import { auth, firestore } from "./firebase/firebase";
import { useEffect } from "react";
import { doc, updateDoc } from "firebase/firestore";
import useAuthStore from "./store/authStore";

function App() {
	const [authUser] = useAuthState(auth);
	const storeUser = useAuthStore((state) => state.user);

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
				<Route path='/:username' element={<ProfilePage />} />
			</Routes>
		</PageLayout>
	);
}

export default App;
