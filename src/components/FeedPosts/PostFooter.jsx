import React, { useRef, useState } from 'react';
import { Box, Button, Flex, Input, InputGroup, InputRightElement, useDisclosure } from '@chakra-ui/react';
import { Text } from '@chakra-ui/react';
import { CommentLogo, NotificationsLogo, UnlikeLogo } from '../../assets/constants';
import { BsBookmark, BsBookmarkFill, BsSend } from 'react-icons/bs';
import usePostComment from '../../hooks/usePostComment';
import useAuthStore from '../../store/authStore';
import useLikePost from '../../hooks/useLikePost';
import useShowToast from '../../hooks/useShowToast';
import { arrayRemove, arrayUnion, doc, updateDoc } from 'firebase/firestore';
import { firestore } from '../../firebase/firebase';
import { timeAgo } from '../../utils/timeAgo';
import CommentsModal from "../Modals/CommentsModal";
import ShareModal from "../Modals/ShareModal";

const PostFooter = ({ post, isProfilePage, creatorProfile }) => {
    const { isCommenting, handlePostComment } = usePostComment();
    const [comment, setComment] = useState('');
    const authUser = useAuthStore((state) => state.user);
    const setAuthUser = useAuthStore((state) => state.setUser);
    const showToast = useShowToast();
    const commentRef = useRef(null);
    const { handleLikePost, isLiked, likes } = post ? useLikePost(post) : { handleLikePost: () => {}, isLiked: false, likes: 0 };
    const { isOpen, onOpen, onClose } = useDisclosure();
    const { isOpen: isShareOpen, onOpen: onShareOpen, onClose: onShareClose } = useDisclosure();

    const savedPosts = Array.isArray(authUser?.savedPosts) ? authUser.savedPosts : [];
    const isSaved = post ? savedPosts.includes(post.id) : false;

    const handleSavePost = async () => {
        if (!authUser) return showToast("Error", "You must be logged in to save a post", "error");
        try {
            const userRef = doc(firestore, "users", authUser.uid);
            await updateDoc(userRef, {
                savedPosts: isSaved ? arrayRemove(post.id) : arrayUnion(post.id),
            });

            const updatedSaved = isSaved
                ? savedPosts.filter((id) => id !== post.id)
                : [...savedPosts, post.id];

            const updatedUser = { ...authUser, savedPosts: updatedSaved };
            setAuthUser(updatedUser);
            localStorage.setItem("user-info", JSON.stringify(updatedUser));
        } catch (error) {
            showToast("Error", error.message, "error");
        }
    };

    const handleSubmitComment = async () => {
        await handlePostComment(post.id, comment);
        setComment('');
    };

    const sharedPostData = post ? {
        type: "post",
        id: post.id,
        ownerUsername: creatorProfile?.username || "user",
        thumbnail: post.imageURLs?.[0] || post.imageURL || "",
        caption: post.caption || "",
    } : null;

    return (
        <Box mb={10} marginTop={"auto"}>
            <Flex alignItems={"center"} justifyContent={"space-between"} w={"full"} pt={0} mb={2} mt={4}>
                <Flex alignItems={"center"} gap={4}>
                    <Box onClick={handleLikePost} cursor={"pointer"} fontSize={18}>
                        {!isLiked ? (<NotificationsLogo />) : (<UnlikeLogo />)}
                    </Box>
                    <Box cursor={"pointer"} fontSize={18} onClick={() => commentRef.current?.focus()}>
                        <CommentLogo />
                    </Box>
                    {authUser && post && (
                        <Box cursor={"pointer"} fontSize={18} onClick={onShareOpen} title="Share to friend">
                            <BsSend size={19} />
                        </Box>
                    )}
                </Flex>

                {authUser && post && (
                    <Box onClick={handleSavePost} cursor={"pointer"} fontSize={20}>
                        {isSaved ? <BsBookmarkFill color="white" /> : <BsBookmark />}
                    </Box>
                )}
            </Flex>

            <Text fontWeight={600} fontSize={"sm"}>
                {likes} likes
            </Text>
            {isProfilePage && (
                <Text fontSize={12} color={"gray"}>
                    Posted {timeAgo(post.createdAt)}
                </Text>
            )}
            {!isProfilePage && (
                <>
                    <Text fontSize={'sm'} fontWeight={700}>
                        {creatorProfile?.username}{" "}
                        <Text as='span' fontWeight={400}>
                            {post.caption}
                        </Text>
                    </Text>
                    {post.comments?.length > 0 && (
                        <Text fontSize='sm' color={"gray"} cursor={"pointer"} onClick={onOpen}>
                            View all {post.comments.length} comments
                        </Text>
                    )}
                    {isOpen ? <CommentsModal isOpen={isOpen} onClose={onClose} post={post} /> : null}
                </>
            )}
            {authUser && (
                <Flex alignItems={"center"} gap={2} justifyContent={"center"} w={"full"}>
                    <InputGroup>
                        <Input variant={"flushed"} placeholder={"Add a comment.."} fontSize={14} onChange={(e) => setComment(e.target.value)} value={comment} ref={commentRef} />
                        <InputRightElement>
                            <Button fontSize={14} color={"blue.500"} fontWeight={600} cursor={"pointer"} _hover={{ color: "white" }} bg={"transparent"} onClick={handleSubmitComment} isLoading={isCommenting}>
                                Post
                            </Button>
                        </InputRightElement>
                    </InputGroup>
                </Flex>
            )}

            <ShareModal isOpen={isShareOpen} onClose={onShareClose} sharedItem={sharedPostData} />
        </Box>
    );
};

export default PostFooter;
