import { useEffect, useState } from "react";
import usePostStore from "../store/postStore";
import useAuthStore from "../store/authStore";
import useShowToast from "./useShowToast";
import { collection, getDocs } from "firebase/firestore";
import { firestore } from "../firebase/firebase";

const useGetFeedPosts = () => {
	const [isLoading, setIsLoading] = useState(true);
	const { posts, setPosts } = usePostStore();
	const authUser = useAuthStore((state) => state.user);
	const showToast = useShowToast();

	const followingKey = JSON.stringify(authUser?.following || []);
	const blockedKey = JSON.stringify(authUser?.blockedUsers || []);

	useEffect(() => {
		const getFeedPosts = async () => {
			if (!authUser?.uid) {
				setIsLoading(false);
				return;
			}
			setIsLoading(true);
			try {
				const followingList = Array.isArray(authUser.following) ? authUser.following : [];
				const blockedList = Array.isArray(authUser.blockedUsers) ? authUser.blockedUsers : [];

				// Fetch all users to check Public vs Private accounts & Blocked status
				const usersSnap = await getDocs(collection(firestore, "users"));
				const usersMap = {};
				usersSnap.forEach((uDoc) => {
					usersMap[uDoc.id] = uDoc.data();
				});

				// Fetch all posts and filter out blocked users
				const postsSnap = await getDocs(collection(firestore, "posts"));
				const feedPosts = [];

				postsSnap.forEach((pDoc) => {
					const data = pDoc.data();
					const creator = usersMap[data.createdBy];

					// Hide posts if I blocked creator OR creator blocked me
					if (blockedList.includes(data.createdBy)) return;
					if (Array.isArray(creator?.blockedUsers) && creator.blockedUsers.includes(authUser.uid)) return;

					const isOwn = data.createdBy === authUser.uid;
					const isFollowingCreator = followingList.includes(data.createdBy);
					const isPublicCreator = creator && !creator.isPrivate;

					if (isOwn || isFollowingCreator || isPublicCreator) {
						feedPosts.push({ id: pDoc.id, ...data });
					}
				});

				feedPosts.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
				setPosts(feedPosts);
			} catch (error) {
				console.error("Feed posts error:", error);
				showToast("Error", error.message, "error");
			} finally {
				setIsLoading(false);
			}
		};

		getFeedPosts();
	}, [authUser?.uid, followingKey, blockedKey, setPosts, showToast]);

	return { isLoading, posts };
};

export default useGetFeedPosts;
