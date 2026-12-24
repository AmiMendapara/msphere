import { useEffect, useState } from 'react';
import useAuthStore from '../store/authStore';
import useUserProfileStore from '../store/userProfileStore';
import useShowToast from './useShowToast';
import { firestore, sendPushAlert } from '../firebase/firebase';
import { arrayRemove, arrayUnion, doc, getDoc, onSnapshot, updateDoc } from 'firebase/firestore';

const useFollowUser = (userId) => {
    const [isUpdating, setIsUpdating] = useState(false);
    const [isFollowing, setIsFollowing] = useState(false);
    const [isRequested, setIsRequested] = useState(false);
    const authUser = useAuthStore((state) => state.user);
    const setAuthUser = useAuthStore((state) => state.setUser);
    const { userProfile, setUserProfile } = useUserProfileStore();
    const showToast = useShowToast();

      // Keep logged-in user's following/followers synced in real-time
    useEffect(() => {
        if (!authUser?.uid) return;
        const unsubAuth = onSnapshot(doc(firestore, "users", authUser.uid), (snap) => {
            if (snap.exists()) {
                const data = snap.data();
                const mergedUser = { ...authUser, ...data, uid: snap.id };
                const prevFollowing = JSON.stringify(authUser.following || []);
                const nextFollowing = JSON.stringify(mergedUser.following || []);
                const prevFollowers = JSON.stringify(authUser.followers || []);
                const nextFollowers = JSON.stringify(mergedUser.followers || []);
                if (prevFollowing !== nextFollowing || prevFollowers !== nextFollowers || authUser.isPrivate !== mergedUser.isPrivate) {
                    setAuthUser(mergedUser);
                    localStorage.setItem("user-info", JSON.stringify(mergedUser));
                }
            }
        });
        return () => unsubAuth();
    }, [authUser?.uid]);


    // Real-time listener on target user for following & followRequests status
    useEffect(() => {
        if (!authUser?.uid || !userId || authUser.uid === userId) return;

        const followingList = Array.isArray(authUser.following) ? authUser.following : [];
        if (followingList.includes(userId)) {
            setIsFollowing(true);
            setIsRequested(false);
        } else {
            setIsFollowing(false);
        }

        const unsubTarget = onSnapshot(doc(firestore, "users", userId), (targetSnap) => {
            if (targetSnap.exists()) {
                const tData = targetSnap.data();
                const followers = Array.isArray(tData.followers) ? tData.followers : [];
                const requests = Array.isArray(tData.followRequests) ? tData.followRequests : [];

                if (followers.includes(authUser.uid)) {
                    setIsFollowing(true);
                    setIsRequested(false);
                } else {
                    setIsFollowing(false);
                    setIsRequested(requests.includes(authUser.uid));
                }

                if (userProfile && userProfile.uid === userId) {
                    setUserProfile({ ...userProfile, ...tData });
                }
            }
        });

        return () => unsubTarget();
    }, [authUser?.uid, authUser?.following, userId]);

    const handleFollowUser = async () => {
        if (!authUser || !userId) return;
        setIsUpdating(true);
        try {
            const currentUserRef = doc(firestore, "users", authUser.uid);
            const targetUserRef = doc(firestore, "users", userId);

            const currentFollowing = Array.isArray(authUser.following) ? authUser.following : [];
            const profileFollowers = Array.isArray(userProfile?.followers) ? userProfile.followers : [];

            if (isFollowing) {
                // Unfollow
                await updateDoc(currentUserRef, { following: arrayRemove(userId) });
                await updateDoc(targetUserRef, { followers: arrayRemove(authUser.uid) });

                const updatedFollowing = currentFollowing.filter((uid) => uid !== userId);
                setAuthUser({ ...authUser, following: updatedFollowing });
                if (userProfile && userProfile.uid === userId) {
                    setUserProfile({
                        ...userProfile,
                        followers: profileFollowers.filter((uid) => uid !== authUser.uid),
                    });
                }
                localStorage.setItem("user-info", JSON.stringify({ ...authUser, following: updatedFollowing }));
                setIsFollowing(false);
            } else if (isRequested) {
                // Cancel Follow Request
                await updateDoc(targetUserRef, { followRequests: arrayRemove(authUser.uid) });
                setIsRequested(false);
                showToast("Info", "Follow request cancelled", "info");
            } else {
                // Check if target user is Private or Public
                const targetSnap = await getDoc(targetUserRef);
                const isTargetPrivate = Boolean(targetSnap.exists() && targetSnap.data().isPrivate);

                if (isTargetPrivate) {
                    // Private Account -> Send Follow Request
                    await updateDoc(targetUserRef, { followRequests: arrayUnion(authUser.uid) });
                    setIsRequested(true);
                    showToast("Success", "Follow request sent", "success");
                     if (isTargetPrivate) {
                    // Private Account -> Send Follow Request
                    await updateDoc(targetUserRef, { followRequests: arrayUnion(authUser.uid) });
                    setIsRequested(true);
                    showToast("Success", "Follow request sent", "success");

                    sendPushAlert({
                        recipientUid: userId,
                        title: `👤 Follow Request`,
                        body: `@${authUser.username} requested to follow you.`,
                        url: "/",
                        category: "activity",
                    });
                } else {
                    // Public Account -> Follow Directly!
                    await updateDoc(currentUserRef, { following: arrayUnion(userId) });
                    await updateDoc(targetUserRef, { followers: arrayUnion(authUser.uid) });

                    const updatedFollowing = [...new Set([...currentFollowing, userId])];
                    setAuthUser({ ...authUser, following: updatedFollowing });
                    if (userProfile && userProfile.uid === userId) {
                        setUserProfile({
                            ...userProfile,
                            followers: [...new Set([...profileFollowers, authUser.uid])],
                        });
                    }
                    localStorage.setItem("user-info", JSON.stringify({ ...authUser, following: updatedFollowing }));
                    setIsFollowing(true);
                    showToast("Success", "Following", "success");
                }
            }
        } catch (error) {
            showToast("Error", error.message, "error");
        } finally {
            setIsUpdating(false);
        }
    };

    return { isUpdating, isFollowing, isRequested, handleFollowUser };
};

export default useFollowUser;
