import {
	Flex,
	VStack,
	GridItem,
	Divider,
	Text,
	Avatar,
	AvatarGroup,
	Image,
	useDisclosure,
	Modal,
	ModalOverlay,
	ModalContent,
	ModalCloseButton,
	ModalBody,
	Button,
	Box,
	IconButton,
} from "@chakra-ui/react";
import { AiFillHeart } from "react-icons/ai";
import { FaComment } from "react-icons/fa";
import { BsChevronLeft, BsChevronRight, BsMusicNoteBeamed, BsPersonFill, BsVolumeMute, BsVolumeUp } from "react-icons/bs";
import { IoCopy } from "react-icons/io5";
import React, { useEffect, useRef, useState } from "react";
import { MdDelete } from "react-icons/md";
import { Link } from "react-router-dom";
import Comment from "../Comment/Comment";
import PostFooter from "../FeedPosts/PostFooter";
import useUserProfileStore from "../../store/userProfileStore";
import useAuthStore from "../../store/authStore";
import useShowToast from "../../hooks/useShowToast";
import useGetUserProfileById from "../../hooks/useGetUserProfileById";
import { firestore } from "../../firebase/firebase";
import { arrayRemove, deleteDoc, doc, updateDoc } from "firebase/firestore";
import usePostStore from "../../store/postStore";
import Caption from "../Comment/Caption";

const ProfilePost = ({ post }) => {
	const { isOpen, onOpen, onClose } = useDisclosure();
	const userProfile = useUserProfileStore((state) => state.userProfile);
	const authUser = useAuthStore((state) => state.user);
	const { userProfile: originalCreator } = useGetUserProfileById(post.createdBy);
	const showToast = useShowToast();
	const [isDeleting, setIsDeleting] = useState(false);

	const images = post.imageURLs?.length > 0 ? post.imageURLs : post.imageURL ? [post.imageURL] : [];
	const [slideIdx, setSlideIdx] = useState(0);
	const [showTags, setShowTags] = useState(false);
	const touchStartX = useRef(null);

	const audioRef = useRef(null);
	const [isPlaying, setIsPlaying] = useState(false);

	const deletePost = usePostStore((state) => state.deletePost);
	const decrementPostsCount = useUserProfileStore((state) => state.decrementPostsCount);

	const currentSlideTags = Array.isArray(post.tags) ? post.tags.filter((t) => (t.slideIdx || 0) === slideIdx) : [];

	useEffect(() => {
		const audio = audioRef.current;
		if (!audio || !post.songURL) return;
		const start = post.songStartSec || 0;
		const loopClip = () => {
			if (audio.currentTime >= start + 15) {
				audio.currentTime = start;
			}
		};
		audio.addEventListener("timeupdate", loopClip);
		return () => audio.removeEventListener("timeupdate", loopClip);
	}, [post.songURL, post.songStartSec]);

	useEffect(() => {
		const audio = audioRef.current;
		if (!audio || !post.songURL) return;

		if (isOpen) {
			audio.currentTime = post.songStartSec || 0;
			audio.play().then(() => setIsPlaying(true)).catch(() => setIsPlaying(false));
		} else {
			audio.pause();
			setIsPlaying(false);
		}
	}, [isOpen, post.songURL, post.songStartSec]);

	const toggleAudio = (e) => {
		e.stopPropagation();
		const audio = audioRef.current;
		if (!audio) return;
		if (isPlaying) {
			audio.pause();
			setIsPlaying(false);
		} else {
			audio.currentTime = post.songStartSec || 0;
			audio.play().then(() => setIsPlaying(true)).catch(() => {});
		}
	};

	const handleTouchStart = (e) => {
		touchStartX.current = e.touches[0].clientX;
	};

	const handleTouchEnd = (e) => {
		if (touchStartX.current === null || images.length <= 1) return;
		const diff = touchStartX.current - e.changedTouches[0].clientX;
		if (diff > 40 && slideIdx < images.length - 1) {
			setSlideIdx((p) => p + 1);
		} else if (diff < -40 && slideIdx > 0) {
			setSlideIdx((p) => p - 1);
		}
		touchStartX.current = null;
	};

	const handleDeletePost = async () => {
		if (!window.confirm("Are you sure you want to delete this post?")) return;
		if (isDeleting) return;
		setIsDeleting(true);
		try {
			if (audioRef.current) {
				audioRef.current.pause();
			}
			await deleteDoc(doc(firestore, "posts", post.id));
			await updateDoc(doc(firestore, "users", post.createdBy), {
				posts: arrayRemove(post.id),
			}).catch(() => {});
			if (post.collaboratorUid) {
				await updateDoc(doc(firestore, "users", post.collaboratorUid), {
					posts: arrayRemove(post.id),
				}).catch(() => {});
			}
			deletePost(post.id);
			decrementPostsCount(post.id);
			onClose();
			showToast("Success", "Post deleted successfully", "success");
		} catch (error) {
			showToast("Error", error.message, "error");
		} finally {
			setIsDeleting(false);
		}
	};

	const creatorInfo = originalCreator || userProfile;
	const collab = post.collaborator;
	const canDelete = authUser?.uid === post.createdBy || authUser?.uid === post.collaboratorUid;

	return (
		<>
			<GridItem
				cursor={"pointer"}
				borderRadius={4}
				overflow={"hidden"}
				borderColor={"whiteAlpha.300"}
				position={"relative"}
				aspectRatio={1 / 1}
				onClick={() => {
					setSlideIdx(0);
					setShowTags(false);
					onOpen();
				}}
			>
				{images.length > 1 && (
					<Box position={"absolute"} top={2} right={2} zIndex={2} color={"white"} filter={"drop-shadow(0 1px 3px rgba(0,0,0,0.8))"}>
						<IoCopy size={18} />
					</Box>
				)}

				{collab && (
					<Box position={"absolute"} top={2} left={2} zIndex={2} bg={"blackAlpha.700"} px={1.5} py={0.5} borderRadius={"md"} fontSize={"10px"} fontWeight={"bold"} color={"purple.200"}>
						🤝 Collab
					</Box>
				)}

				<Flex
					opacity={0}
					_hover={{ opacity: 1 }}
					position={"absolute"}
					top={0}
					left={0}
					right={0}
					bottom={0}
					bg={"blackAlpha.700"}
					transition={"all 0.3s ease"}
					zIndex={1}
					justifyContent={"center"}
				>
					<Flex alignItems={"center"} justifyContent={"center"} gap={50}>
						<Flex>
							<AiFillHeart size={20} />
							<Text fontWeight={"bold"} ml={2}>
								{post.likes?.length || 0}
							</Text>
						</Flex>
						<Flex>
							<FaComment size={20} />
							<Text fontWeight={"bold"} ml={2}>
								{post.comments?.length || 0}
							</Text>
						</Flex>
					</Flex>
				</Flex>

				<Image src={images[0] || post.imageURL} alt='profile post' w={"100%"} h={"100%"} objectFit={"cover"} />
			</GridItem>

			<Modal isOpen={isOpen} onClose={onClose} isCentered={true} size={{ base: "full", md: "5xl" }}>
				<ModalOverlay />
				<ModalContent bg={"black"} color={"white"}>
					<ModalCloseButton zIndex={10} />
					<ModalBody bg={"black"} pb={5} pt={{ base: 10, md: 4 }} overflowY={"auto"}>
						<Flex
							gap={4}
							direction={{ base: "column", md: "row" }}
							w={{ base: "100%", sm: "85%", md: "full" }}
							mx={"auto"}
							maxH={{ base: "none", md: "90vh" }}
							minH={{ base: "auto", md: "50vh" }}
						>
							<Flex
								borderRadius={4}
								overflow={"hidden"}
								border={"1px solid"}
								borderColor={"whiteAlpha.300"}
								flex={1.5}
								justifyContent={"center"}
								alignItems={"center"}
								position={"relative"}
								onTouchStart={handleTouchStart}
								onTouchEnd={handleTouchEnd}
								onClick={() => currentSlideTags.length > 0 && setShowTags((prev) => !prev)}
							>
								{post.songURL && <audio ref={audioRef} src={post.songURL} loop preload='auto' />}

								<Image src={images[slideIdx] || post.imageURL} alt='profile post' maxH={{ base: "380px", md: "80vh" }} objectFit={"contain"} userSelect={"none"} />

								{showTags && currentSlideTags.map((tag) => (
									<Box
										key={tag.uid}
										as={Link}
										to={`/${tag.username}`}
										onClick={(e) => {
											e.stopPropagation();
											onClose();
										}}
										position={"absolute"}
										left={`${tag.x}%`}
										top={`${tag.y}%`}
										transform={"translate(-50%, -50%)"}
										bg={"blackAlpha.850"}
										color={"white"}
										border={"1px solid"}
										borderColor={"whiteAlpha.400"}
										px={2.5}
										py={1}
										borderRadius={"md"}
										fontSize={"xs"}
										fontWeight={"bold"}
										boxShadow={"lg"}
										zIndex={5}
										_hover={{ bg: "pink.600" }}
									>
										@{tag.username}
									</Box>
								))}

								{currentSlideTags.length > 0 && (
									<IconButton
										icon={<BsPersonFill size={14} />}
										position={"absolute"}
										bottom={3}
										left={3}
										size={"xs"}
										borderRadius={"full"}
										bg={showTags ? "pink.500" : "blackAlpha.800"}
										color={"white"}
										_hover={{ bg: "pink.600" }}
										onClick={(e) => {
											e.stopPropagation();
											setShowTags((prev) => !prev);
										}}
										aria-label='Show tagged people'
										zIndex={4}
									/>
								)}

								{images.length > 1 && (
									<>
										{slideIdx > 0 && (
											<IconButton
												icon={<BsChevronLeft />}
												size={"xs"}
												borderRadius={"full"}
												position={"absolute"}
												left={2}
												top={"50%"}
												transform={"translateY(-50%)"}
												bg={"blackAlpha.700"}
												color={"white"}
												onClick={(e) => {
													e.stopPropagation();
													setSlideIdx((p) => p - 1);
												}}
												aria-label='Previous photo'
												zIndex={3}
											/>
										)}
										{slideIdx < images.length - 1 && (
											<IconButton
												icon={<BsChevronRight />}
												size={"xs"}
												borderRadius={"full"}
												position={"absolute"}
												right={2}
												top={"50%"}
												transform={"translateY(-50%)"}
												bg={"blackAlpha.700"}
												color={"white"}
												onClick={(e) => {
													e.stopPropagation();
													setSlideIdx((p) => p + 1);
												}}
												aria-label='Next photo'
												zIndex={3}
											/>
										)}
										<Flex position={"absolute"} bottom={3} left={"50%"} transform={"translateX(-50%)"} gap={1.5} bg={"blackAlpha.600"} px={2.5} py={1} borderRadius={"full"} zIndex={3} onClick={(e) => e.stopPropagation()}>
											{images.map((_, idx) => (
												<Box
													key={idx}
													w={slideIdx === idx ? "7px" : "5px"}
													h={slideIdx === idx ? "7px" : "5px"}
													borderRadius={"full"}
													bg={slideIdx === idx ? "blue.400" : "whiteAlpha.700"}
													cursor={"pointer"}
													onClick={() => setSlideIdx(idx)}
												/>
											))}
										</Flex>
									</>
								)}

								{post.songURL && (
									<IconButton
										icon={isPlaying ? <BsVolumeUp size={16} /> : <BsVolumeMute size={16} />}
										position={"absolute"}
										bottom={3}
										right={3}
										size={"sm"}
										borderRadius={"full"}
										bg={"blackAlpha.800"}
										color={"white"}
										_hover={{ bg: "black" }}
										onClick={toggleAudio}
										aria-label='Toggle Song'
										zIndex={4}
									/>
								)}
							</Flex>

							<Flex flex={1} flexDir={"column"} px={{ base: 2, md: 10 }} display={"flex"}>
								<Flex alignItems={"center"} justifyContent={"space-between"}>
									<Flex alignItems={"center"} gap={3}>
										{collab ? (
											<AvatarGroup size='sm' max={2}>
												<Avatar as={Link} to={`/${creatorInfo.username}`} src={creatorInfo.profilePicURL} />
												<Avatar as={Link} to={`/${collab.username}`} src={collab.profilePicURL} />
											</AvatarGroup>
										) : (
											<Avatar src={creatorInfo.profilePicURL} size={"sm"} name='User avatar' />
										)}
										<Text fontWeight={"bold"} fontSize={12}>
											{collab ? `${creatorInfo.username} & ${collab.username}` : creatorInfo.username}
										</Text>
									</Flex>
									{canDelete && (
										<Button
											size={"sm"}
											bg={"transparent"}
											_hover={{ bg: "whiteAlpha.300", color: "red.600" }}
											borderRadius={4}
											p={1}
											onClick={handleDeletePost}
											isLoading={isDeleting}
										>
											<MdDelete size={20} cursor={"pointer"} />
										</Button>
									)}
								</Flex>

								{post.songName && (
									<Flex mt={2} align={"center"} gap={1.5} fontSize={"xs"} color={"blue.300"}>
										<BsMusicNoteBeamed />
										<Text noOfLines={1} fontWeight={"600"}>{post.songName}</Text>
									</Flex>
								)}

								<Divider my={3} bg={"gray.500"} />
								<VStack w={"full"} alignItems={"start"} maxH={{ base: "200px", md: "350px" }} overflow={"auto"}>
									{post.caption && <Caption post={post} />}
									{post.comments?.map((comment, index) => (
										<Comment key={comment.id || index} comment={comment} postId={post.id} />
									))}
								</VStack>
								<Divider my={3} bg={"gray.800"} />
								<PostFooter isProfilePage={true} post={post} creatorProfile={creatorInfo} />
							</Flex>
						</Flex>
					</ModalBody>
				</ModalContent>
			</Modal>
		</>
	);
};

export default ProfilePost;
