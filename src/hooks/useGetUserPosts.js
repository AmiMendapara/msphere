import { useEffect, useState } from "react";
import usePostStore from "../store/postStore";
import useShowToast from "./useShowToast";
import useUserProfileStore from "../store/userProfileStore";
import { collection, getDocs, query, where } from "firebase/firestore";
import { firestore } from "../firebase/firebase";

const useGetUserPosts = () => {
	const [isLoading, setIsLoading] = useState(true);
	const { posts, setPosts } = usePostStore();
	const showToast = useShowToast();
	const userProfile = useUserProfileStore((state) => state.userProfile);

	useEffect(() => {
		const getPosts = async () => {
			if (!userProfile) return;
			setIsLoading(true);
			setPosts([]);
			try {
				const createdQuery = query(
					collection(firestore, "posts"),
					where("createdBy", "==", userProfile.uid)
				);
				const collabQuery = query(
					collection(firestore, "posts"),
					where("collaboratorUid", "==", userProfile.uid)
				);

				const [createdSnap, collabSnap] = await Promise.all([
					getDocs(createdQuery),
					getDocs(collabQuery),
				]);

				const postMap = new Map();
				createdSnap.forEach((doc) => {
					postMap.set(doc.id, { ...doc.data(), id: doc.id });
				});
				collabSnap.forEach((doc) => {
					postMap.set(doc.id, { ...doc.data(), id: doc.id });
				});

				const mergedPosts = Array.from(postMap.values());
				mergedPosts.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
				setPosts(mergedPosts);
			} catch (error) {
				showToast("Error", error.message, "error");
				setPosts([]);
			} finally {
				setIsLoading(false);
			}
		};
		getPosts();
	}, [setPosts, userProfile, showToast]);

	return { isLoading, posts };
};

export default useGetUserPosts;
