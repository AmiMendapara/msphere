import { Avatar, Box, Button, Flex, IconButton, Input, Skeleton, SkeletonCircle, Text, VStack } from '@chakra-ui/react';
import useGetUserProfileById from '../../hooks/useGetUserProfileById';
import { Link } from 'react-router-dom';
import { timeAgo } from '../../utils/timeAgo';
import { useState } from 'react';
import { BsHeart, BsHeartFill, BsSend } from 'react-icons/bs';
import useAuthStore from '../../store/authStore';
import usePostStore from '../../store/postStore';
import useShowToast from '../../hooks/useShowToast';
import { arrayRemove, arrayUnion, doc, getDoc, updateDoc } from 'firebase/firestore';
import { firestore } from '../../firebase/firebase';

const Comment = ({ comment, postId }) => {
	const { userProfile, isLoading } = useGetUserProfileById(comment.createdBy);
	const authUser = useAuthStore((state) => state.user);
	const posts = usePostStore((state) => state.posts);
	const setPosts = usePostStore((state) => state.setPosts);
	const showToast = useShowToast();

	const [isReplying, setIsReplying] = useState(false);
	const [replyText, setReplyText] = useState("");
	const [isSubmitting, setIsSubmitting] = useState(false);
	const [showReplies, setShowReplies] = useState(true);

	if (isLoading) return <CommentSkeleton />;
	if (!userProfile) return null;

	const resolvedPostId = postId || comment.postId;
	const likesList = Array.isArray(comment.likes) ? comment.likes : [];
	const isLiked = authUser ? likesList.includes(authUser.uid) : false;
	const repliesList = Array.isArray(comment.replies) ? comment.replies : [];

	const syncPostComments = async (updaterFn) => {
		if (!resolvedPostId) {
			showToast("Info", "Post ID missing for comment action", "info");
			return;
		}
		try {
			const postRef = doc(firestore, "posts", resolvedPostId);
			const snap = await getDoc(postRef);
			if (!snap.exists()) return;
			const currentComments = snap.data().comments || [];
			const updatedComments = currentComments.map((c) => {
				const isMatch = comment.id
					? c.id === comment.id
					: c.createdBy === comment.createdBy && c.createdAt === comment.createdAt && c.comment === comment.comment;
				return isMatch ? updaterFn(c) : c;
			});

			await updateDoc(postRef, { comments: updatedComments });

			setPosts(
				posts.map((p) => (p.id === resolvedPostId ? { ...p, comments: updatedComments } : p))
			);
		} catch (error) {
			showToast("Error", error.message, "error");
		}
	};

	const handleLikeComment = async () => {
		if (!authUser) return showToast("Error", "You must be logged in", "error");
		await syncPostComments((c) => {
			const cLikes = Array.isArray(c.likes) ? c.likes : [];
			const already = cLikes.includes(authUser.uid);
			return {
				...c,
				likes: already ? cLikes.filter((id) => id !== authUser.uid) : [...cLikes, authUser.uid],
			};
		});
	};

	const handleAddReply = async (e) => {
		e.preventDefault();
		if (!authUser) return showToast("Error", "You must be logged in", "error");
		if (!replyText.trim() || isSubmitting) return;
		setIsSubmitting(true);

		const newReply = {
			id: `reply_${Date.now()}_${authUser.uid}`,
			text: replyText.trim(),
			createdBy: authUser.uid,
			username: authUser.username,
			profilePicURL: authUser.profilePicURL || "",
			createdAt: Date.now(),
		};

		await syncPostComments((c) => {
			const existingReplies = Array.isArray(c.replies) ? c.replies : [];
			return {
				...c,
				replies: [...existingReplies, newReply],
			};
		});

		if (comment.createdBy && comment.createdBy !== authUser.uid) {
			await updateDoc(doc(firestore, "users", comment.createdBy), {
				notifications: arrayUnion({
					id: `commentreply_${Date.now()}_${authUser.uid}`,
					type: "comment",
					fromUid: authUser.uid,
					fromUsername: authUser.username,
					fromProfilePic: authUser.profilePicURL || "",
					commentText: `replied to your comment: "${replyText.trim()}"`,
					createdAt: Date.now(),
				}),
			}).catch(() => {});
		}

		setReplyText("");
		setIsReplying(false);
		setShowReplies(true);
		setIsSubmitting(false);
	};

	return (
		<Flex gap={3} w={"full"} alignItems={"flex-start"}>
			<Link to={`/${userProfile.username}`}>
				<Avatar src={userProfile.profilePicURL} size={"sm"} />
			</Link>
			<Flex direction={"column"} flex={1}>
				<Flex justifyContent={"space-between"} alignItems={"flex-start"} gap={2}>
					<Box>
						<Flex gap={2} alignItems={"center"} flexWrap={"wrap"}>
							<Link to={`/${userProfile.username}`}>
								<Text fontWeight={"bold"} fontSize={12}>
									{userProfile.username}
								</Text>
							</Link>
							<Text fontSize={14}>{comment.comment}</Text>
						</Flex>

						<Flex gap={3} alignItems={"center"} mt={0.5} fontSize={11} color={"gray.400"}>
							<Text>{timeAgo(comment.createdAt)}</Text>
							{likesList.length > 0 && (
								<Text fontWeight={"bold"} color={"gray.300"}>
									{likesList.length} {likesList.length === 1 ? "like" : "likes"}
								</Text>
							)}
							{authUser && (
								<Text
									cursor={"pointer"}
									fontWeight={"bold"}
									_hover={{ color: "white" }}
									onClick={() => setIsReplying((prev) => !prev)}
								>
									Reply
								</Text>
							)}
						</Flex>
					</Box>

					<IconButton
						icon={isLiked ? <BsHeartFill color='#F56565' size={12} /> : <BsHeart size={12} />}
						size={"xs"}
						variant={"ghost"}
						onClick={handleLikeComment}
						aria-label='Like comment'
					/>
				</Flex>

				{isReplying && (
					<Flex as='form' onSubmit={handleAddReply} gap={1.5} mt={2} alignItems={"center"}>
						<Input
							size={"xs"}
							placeholder={`Reply to ${userProfile.username}...`}
							value={replyText}
							onChange={(e) => setReplyText(e.target.value)}
							bg={"whiteAlpha.100"}
							border={"none"}
							borderRadius={"full"}
						/>
						<IconButton
							type='submit'
							icon={<BsSend size={11} />}
							size={"xs"}
							colorScheme='blue'
							borderRadius={"full"}
							isLoading={isSubmitting}
							aria-label='Send reply'
						/>
					</Flex>
				)}

				{repliesList.length > 0 && (
					<Box mt={2} pl={3} borderLeft={"1px solid"} borderColor={"whiteAlpha.300"}>
						<Text
							fontSize={"11px"}
							color={"gray.400"}
							cursor={"pointer"}
							mb={1}
							onClick={() => setShowReplies((p) => !p)}
						>
							{showReplies ? `Hide replies (${repliesList.length})` : `View ${repliesList.length} replies`}
						</Text>
						{showReplies && (
							<VStack align={"stretch"} spacing={2}>
								{repliesList.map((rep, idx) => (
									<Flex key={rep.id || idx} gap={2} alignItems={"flex-start"}>
										<Link to={`/${rep.username}`}>
											<Avatar src={rep.profilePicURL} size={"2xs"} />
										</Link>
										<Box>
											<Flex gap={1.5} alignItems={"center"}>
												<Link to={`/${rep.username}`}>
													<Text fontWeight={"bold"} fontSize={"11px"}>
														{rep.username}
													</Text>
												</Link>
												<Text fontSize={"12px"}>{rep.text}</Text>
											</Flex>
											<Text fontSize={"10px"} color={"gray.500"}>
												{timeAgo(rep.createdAt)}
											</Text>
										</Box>
									</Flex>
								))}
							</VStack>
						)}
					</Box>
				)}
			</Flex>
		</Flex>
	);
};

export default Comment;

const CommentSkeleton = () => {
	return (
		<Flex gap={4} w={"full"} alignItems={"center"}>
			<SkeletonCircle h={10} w='10' />
			<Flex gap={1} flexDir={"column"}>
				<Skeleton height={2} width={100} />
				<Skeleton height={2} width={50} />
			</Flex>
		</Flex>
	);
};
