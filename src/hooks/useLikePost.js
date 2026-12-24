import { useState } from 'react';
import useAuthStore from '../store/authStore';
import useShowToast from './useShowToast';
import { arrayRemove, arrayUnion, doc, updateDoc } from 'firebase/firestore';
import { firestore, sendPushAlert } from '../firebase/firebase';


const useLikePost = (post) => {
    const [isUpdating, setIsUpdating] = useState(false);
    const authUser = useAuthStore((state) => state.user);
    const showToast = useShowToast();

    const [likes, setLikes] = useState(post ? post.likes.length : 0);
    const [isLiked, setIsLiked] = useState(post ? post.likes.includes(authUser?.uid) : false);

    const handleLikePost = async () => {
        if (isUpdating) return;
        if (!authUser) return showToast('Error', "You must be logged in to like a post", 'error');
        setIsUpdating(true);
        try {
            const postRef = doc(firestore, 'posts', post.id);
            const nextLikedState = !isLiked;

            await updateDoc(postRef, {
                likes: isLiked ? arrayRemove(authUser.uid) : arrayUnion(authUser.uid),
            });

            // જો બીજા યુઝરની પોસ્ટ Like કરી હોય, તો તેને Notification મોકલો
            if (nextLikedState && post.createdBy && post.createdBy !== authUser.uid) {
                const ownerRef = doc(firestore, 'users', post.createdBy);
                await updateDoc(ownerRef, {
                    notifications: arrayUnion({
                        id: `like_${post.id}_${authUser.uid}_${Date.now()}`,
                        type: "like",
                        fromUid: authUser.uid,
                        fromUsername: authUser.username,
                        fromProfilePic: authUser.profilePicURL || "",
                        postId: post.id,
                        postImage: post.imageURL || "",
                        createdAt: Date.now(),
                    }),
                });
                                sendPushAlert({
                    recipientUid: post.createdBy,
                    title: `❤️ New Like`,
                    body: `@${authUser.username} liked your post.`,
                    url: `/${authUser.username}`,
                    category: "activity",
                });

            }

            setIsLiked(nextLikedState);
            setLikes((prevLikes) => (isLiked ? prevLikes - 1 : prevLikes + 1));
        } catch (error) {
            showToast('Error', error.message, 'error');
        } finally {
            setIsUpdating(false);
        }
    };

    return { isLiked, likes, handleLikePost, isUpdating };
};

export default useLikePost;
