import {
	Avatar,
	Box,
	Button,
	CloseButton,
	Flex,
	Image,
	Input,
	Modal,
	ModalBody,
	ModalCloseButton,
	ModalContent,
	ModalFooter,
	ModalHeader,
	ModalOverlay,
	Textarea,
	Tooltip,
	useDisclosure,
	Text,
	VStack,
	HStack,
	IconButton
} from "@chakra-ui/react";
import { CreatePostLogo } from "../../assets/constants";
import { BsFillImageFill, BsMusicNoteBeamed, BsPlayFill, BsPauseFill, BsPersonPlusFill, BsTagFill } from "react-icons/bs";
import { useEffect, useRef, useState } from "react";
import useShowToast from "../../hooks/useShowToast";
import useAuthStore from "../../store/authStore";
import usePostStore from "../../store/postStore";
import useUserProfileStore from "../../store/userProfileStore";
import { useLocation } from "react-router-dom";
import { addDoc, arrayUnion, collection, doc, getDocs, updateDoc } from "firebase/firestore";
import { firestore } from "../../firebase/firebase";

const compressImage = (dataUrl, maxWidth = 700) => {
	return new Promise((resolve) => {
		const img = new window.Image();
		img.src = dataUrl;
		img.onload = () => {
			const canvas = document.createElement("canvas");
			const scale = Math.min(1, maxWidth / img.width);
			canvas.width = img.width * scale;
			canvas.height = img.height * scale;
			const ctx = canvas.getContext("2d");
			ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
			resolve(canvas.toDataURL("image/jpeg", 0.65));
		};
	});
};

const CreatePost = () => {
	const { isOpen, onOpen, onClose } = useDisclosure();
	const [caption, setCaption] = useState("");
	const [songQuery, setSongQuery] = useState("");
	const [songResults, setSongResults] = useState([]);
	const [selectedSong, setSelectedSong] = useState(null);
	const [songStartSec, setSongStartSec] = useState(0);
	const [isSearchingSong, setIsSearchingSong] = useState(false);

	const [collabQuery, setCollabQuery] = useState("");
	const [collabResults, setCollabResults] = useState([]);
	const [selectedCollab, setSelectedCollab] = useState(null);
	const [isSearchingCollab, setIsSearchingCollab] = useState(false);

	// Photo Tagging State
	const [isTagModalOpen, setIsTagModalOpen] = useState(false);
	const [tagSlideIdx, setTagSlideIdx] = useState(0);
	const [pendingPin, setPendingPin] = useState(null);
	const [tagSearchQuery, setTagSearchQuery] = useState("");
	const [allUsersCache, setAllUsersCache] = useState([]);
	const [photoTags, setPhotoTags] = useState([]); // [{ slideIdx, x, y, uid, username }]

	const previewAudioRef = useRef(null);
	const [isPreviewPlaying, setIsPreviewPlaying] = useState(false);

	const [selectedFiles, setSelectedFiles] = useState([]);
	const imageRef = useRef(null);
	const showToast = useShowToast();
	const authUser = useAuthStore((state) => state.user);
	const { isLoading, handleCreatePost } = useCreatePost();

	useEffect(() => {
		const audio = previewAudioRef.current;
		if (!audio || !selectedSong) return;

		const handleTimeUpdate = () => {
			if (audio.currentTime >= songStartSec + 15) {
				audio.currentTime = songStartSec;
			}
		};

		audio.addEventListener("timeupdate", handleTimeUpdate);
		return () => audio.removeEventListener("timeupdate", handleTimeUpdate);
	}, [selectedSong, songStartSec]);

	useEffect(() => {
		if (!isOpen && previewAudioRef.current) {
			previewAudioRef.current.pause();
			setIsPreviewPlaying(false);
		}
	}, [isOpen]);

	const openTaggingModal = async () => {
		if (selectedFiles.length === 0) return;
		setTagSlideIdx(0);
		setPendingPin(null);
		setTagSearchQuery("");
		setIsTagModalOpen(true);
		if (allUsersCache.length === 0) {
			try {
				const snap = await getDocs(collection(firestore, "users"));
				const list = [];
				snap.forEach((d) => {
					const u = d.data();
					if (u.uid !== authUser?.uid) list.push(u);
				});
				setAllUsersCache(list);
			} catch (e) {}
		}
	};

	const handleTagCanvasClick = (e) => {
		const rect = e.currentTarget.getBoundingClientRect();
		const x = Math.min(88, Math.max(12, Math.round(((e.clientX - rect.left) / rect.width) * 100)));
		const y = Math.min(88, Math.max(12, Math.round(((e.clientY - rect.top) / rect.height) * 100)));
		setPendingPin({ x, y });
		setTagSearchQuery("");
	};

	const handleSelectTagUser = (u) => {
		if (!pendingPin) return;
		setPhotoTags((prev) => {
			const filtered = prev.filter((t) => !(t.slideIdx === tagSlideIdx && t.uid === u.uid));
			return [...filtered, { slideIdx: tagSlideIdx, x: pendingPin.x, y: pendingPin.y, uid: u.uid, username: u.username }];
		});
		setPendingPin(null);
		setTagSearchQuery("");
	};

	const removePhotoTag = (slideIdx, uid) => {
		setPhotoTags((prev) => prev.filter((t) => !(t.slideIdx === slideIdx && t.uid === uid)));
	};

	const togglePreviewSong = () => {
		const audio = previewAudioRef.current;
		if (!audio) return;

		if (isPreviewPlaying) {
			audio.pause();
			setIsPreviewPlaying(false);
		} else {
			audio.currentTime = songStartSec;
			audio.play().then(() => setIsPreviewPlaying(true)).catch(() => {});
		}
	};

	const handleStartSecChange = (val) => {
		setSongStartSec(val);
		const audio = previewAudioRef.current;
		if (audio) {
			audio.currentTime = val;
			if (!isPreviewPlaying) {
				audio.play().then(() => setIsPreviewPlaying(true)).catch(() => {});
			}
		}
	};

	const handleRemoveSong = () => {
		if (previewAudioRef.current) {
			previewAudioRef.current.pause();
		}
		setIsPreviewPlaying(false);
		setSelectedSong(null);
		setSongStartSec(0);
	};

	const handleSearchPostSongs = async () => {
		if (!songQuery.trim()) return;
		setIsSearchingSong(true);
		try {
			const baseUrl = ["https://itunes", "apple", "com/search"].join(".");
			const res = await fetch(`${baseUrl}?term=${encodeURIComponent(songQuery)}&media=music&limit=5`);
			const data = await res.json();
			setSongResults(data.results || []);
		} catch (e) {
		} finally {
			setIsSearchingSong(false);
		}
	};

	const handleSearchCollabUser = async () => {
		const term = collabQuery.trim().toLowerCase();
		if (!term) return;
		setIsSearchingCollab(true);
		try {
			const snap = await getDocs(collection(firestore, "users"));
			const matches = [];
			snap.forEach((d) => {
				const u = d.data();
				if (u.uid !== authUser?.uid && (u.username?.toLowerCase().includes(term) || u.fullName?.toLowerCase().includes(term))) {
					matches.push(u);
				}
			});
			setCollabResults(matches.slice(0, 5));
		} catch (e) {
		} finally {
			setIsSearchingCollab(false);
		}
	};

	const handleMultiImageChange = (e) => {
		const files = Array.from(e.target.files);
		if (!files.length) return;

		const remainingSlots = 5 - selectedFiles.length;
		if (remainingSlots <= 0) {
			showToast("Limit Reached", "You can upload up to 5 photos per post", "warning");
			return;
		}

		const filesToProcess = files.slice(0, remainingSlots);
		if (files.length > remainingSlots) {
			showToast("Info", "Only the first 5 photos were selected", "info");
		}

		filesToProcess.forEach((file) => {
			if (!file.type.startsWith("image/")) {
				showToast("Error", "Please select image files only", "error");
				return;
			}
			const reader = new FileReader();
			reader.onloadend = () => {
				setSelectedFiles((prev) => (prev.length < 5 ? [...prev, reader.result] : prev));
			};
			reader.readAsDataURL(file);
		});

		e.target.value = "";
	};

	const removeSelectedImage = (indexToRemove) => {
		setSelectedFiles((prev) => prev.filter((_, idx) => idx !== indexToRemove));
		setPhotoTags((prev) =>
			prev
				.filter((t) => t.slideIdx !== indexToRemove)
				.map((t) => (t.slideIdx > indexToRemove ? { ...t, slideIdx: t.slideIdx - 1 } : t))
		);
	};

	const handlePostCreation = async () => {
		try {
			if (previewAudioRef.current) {
				previewAudioRef.current.pause();
				setIsPreviewPlaying(false);
			}
			const success = await handleCreatePost(selectedFiles, caption, selectedSong, songStartSec, selectedCollab, photoTags);
			if (success) {
				onClose();
				setCaption("");
				setSelectedFiles([]);
				setSelectedSong(null);
				setSongQuery("");
				setSongStartSec(0);
				setSelectedCollab(null);
				setCollabQuery("");
				setCollabResults([]);
				setPhotoTags([]);
			}
		} catch (error) {
			showToast("Error", error.message, "error");
		}
	};

	const filteredTagUsers = allUsersCache
		.filter((u) => {
			const q = tagSearchQuery.trim().toLowerCase();
			if (!q) return true;
			return u.username?.toLowerCase().includes(q) || u.fullName?.toLowerCase().includes(q);
		})
		.slice(0, 6);

	return (
		<>
			<Tooltip
				hasArrow
				label={"Create"}
				placement='right'
				ml={1}
				openDelay={500}
				display={{ base: "block", md: "none" }}
			>
				<Flex
					alignItems={"center"}
					gap={4}
					_hover={{ bg: "whiteAlpha.400" }}
					borderRadius={6}
					p={2}
					w={{ base: 10, md: "full" }}
					justifyContent={{ base: "center", md: "flex-start" }}
					onClick={onOpen}
				>
					<CreatePostLogo />
					<Box display={{ base: "none", md: "block" }}>Create</Box>
				</Flex>
			</Tooltip>

			<Modal isOpen={isOpen} onClose={onClose} size='xl'>
				<ModalOverlay />

				<ModalContent bg={"black"} border={"1px solid gray"}>
					<ModalHeader>Create Post</ModalHeader>
					<ModalCloseButton />
					<ModalBody pb={6}>
						<Textarea
							placeholder='Post caption...'
							value={caption}
							onChange={(e) => setCaption(e.target.value)}
						/>

						{/* Invite Collaborator Section */}
						<Box mt={3} p={2.5} bg={"whiteAlpha.100"} borderRadius={"md"}>
							<Flex align={"center"} justify={"space-between"} mb={2}>
								<Flex align={"center"} gap={1.5} color={"purple.300"} fontSize={"xs"} fontWeight={"bold"}>
									<BsPersonPlusFill />
									<Text noOfLines={1}>
										{selectedCollab ? `Collaborator: @${selectedCollab.username}` : "Add Collaborator (Dual Profile Post)"}
									</Text>
								</Flex>
								{selectedCollab && (
									<Button size={"xs"} colorScheme='red' variant='ghost' onClick={() => setSelectedCollab(null)}>
										Remove
									</Button>
								)}
							</Flex>
							{!selectedCollab && (
								<>
									<Flex gap={2}>
										<Input
											size={"xs"}
											placeholder='Search friend username to collab...'
											value={collabQuery}
											onChange={(e) => setCollabQuery(e.target.value)}
											onKeyDown={(e) => e.key === "Enter" && handleSearchCollabUser()}
											bg={"blackAlpha.500"}
											border={"none"}
										/>
										<Button size={"xs"} colorScheme='purple' onClick={handleSearchCollabUser} isLoading={isSearchingCollab}>
											Find
										</Button>
									</Flex>
									{collabResults.length > 0 && (
										<VStack align={"stretch"} spacing={1} mt={2} maxH={"100px"} overflowY={"auto"}>
											{collabResults.map((u) => (
												<Flex
													key={u.uid}
													p={1.5}
													bg={"blackAlpha.600"}
													borderRadius={"md"}
													cursor={"pointer"}
													align={"center"}
													gap={2}
													_hover={{ bg: "whiteAlpha.200" }}
													onClick={() => {
														setSelectedCollab({
															uid: u.uid,
															username: u.username,
															profilePicURL: u.profilePicURL || "",
														});
														setCollabResults([]);
														setCollabQuery("");
													}}
												>
													<Avatar src={u.profilePicURL} size={"xs"} />
													<Text fontSize={"xs"} fontWeight={"bold"}>{u.username}</Text>
													<Text fontSize={"10px"} color={"gray.400"}>{u.fullName}</Text>
												</Flex>
											))}
										</VStack>
									)}
								</>
							)}
						</Box>

						{/* Add Music Section */}
						<Box mt={3} p={2.5} bg={"whiteAlpha.100"} borderRadius={"md"}>
							<Flex align={"center"} justify={"space-between"} mb={2}>
								<Flex align={"center"} gap={1.5} color={"blue.300"} fontSize={"xs"} fontWeight={"bold"}>
									<BsMusicNoteBeamed />
									<Text noOfLines={1}>{selectedSong ? selectedSong.name : "Add Music to Post"}</Text>
								</Flex>
								{selectedSong && (
									<Button size={"xs"} colorScheme='red' variant='ghost' onClick={handleRemoveSong}>
										Remove
									</Button>
								)}
							</Flex>
							{!selectedSong ? (
								<>
									<Flex gap={2}>
										<Input
											size={"xs"}
											placeholder='Search song for post...'
											value={songQuery}
											onChange={(e) => setSongQuery(e.target.value)}
											onKeyDown={(e) => e.key === "Enter" && handleSearchPostSongs()}
											bg={"blackAlpha.500"}
											border={"none"}
										/>
										<Button size={"xs"} colorScheme='blue' onClick={handleSearchPostSongs} isLoading={isSearchingSong}>
											Search
										</Button>
									</Flex>
									{songResults.length > 0 && (
										<VStack align={"stretch"} spacing={1} mt={2} maxH={"110px"} overflowY={"auto"}>
											{songResults.map((t) => (
												<Flex
													key={t.trackId}
													p={1.5}
													bg={"blackAlpha.600"}
													borderRadius={"md"}
													cursor={"pointer"}
													align={"center"}
													gap={2}
													_hover={{ bg: "whiteAlpha.200" }}
													onClick={() => {
														setSelectedSong({ url: t.previewUrl, name: `${t.trackName} - ${t.artistName}` });
														setSongStartSec(0);
														setSongResults([]);
														setTimeout(() => {
															if (previewAudioRef.current) {
																previewAudioRef.current.currentTime = 0;
																previewAudioRef.current.play().then(() => setIsPreviewPlaying(true)).catch(() => {});
															}
														}, 100);
													}}
												>
													<Image src={t.artworkUrl60} boxSize={"24px"} borderRadius={"sm"} />
													<Text fontSize={"xs"} noOfLines={1}>
														{t.trackName} - {t.artistName}
													</Text>
												</Flex>
											))}
										</VStack>
									)}
								</>
							) : (
								<VStack align={"stretch"} spacing={2}>
									<audio ref={previewAudioRef} src={selectedSong.url} loop />
									<Flex align={"center"} gap={2.5}>
										<IconButton
											icon={isPreviewPlaying ? <BsPauseFill size={16} /> : <BsPlayFill size={16} />}
											size={"xs"}
											colorScheme='blue'
											borderRadius={"full"}
											onClick={togglePreviewSong}
											aria-label='Preview song'
										/>
										<Text fontSize={"11px"} color={"gray.300"} minW={"85px"}>
											{songStartSec}s - {songStartSec + 15}s
										</Text>
										<Input
											type='range'
											min={0}
											max={15}
											value={songStartSec}
											onChange={(e) => handleStartSecChange(Number(e.target.value))}
											size='xs'
										/>
									</Flex>
								</VStack>
							)}
						</Box>

						<Input type='file' accept='image/*' multiple hidden ref={imageRef} onChange={handleMultiImageChange} />

						<Flex align={"center"} justify={"space-between"} mt={"15px"} px={"5px"}>
							<Flex
								align={"center"}
								gap={2}
								cursor={selectedFiles.length >= 5 ? "not-allowed" : "pointer"}
								opacity={selectedFiles.length >= 5 ? 0.5 : 1}
								onClick={() => selectedFiles.length < 5 && imageRef.current.click()}
							>
								<BsFillImageFill size={18} />
								<Text fontSize={"xs"} color={"gray.300"}>
									Add Photos ({selectedFiles.length}/5)
								</Text>
							</Flex>

							{selectedFiles.length > 0 && (
								<Button
									size={"xs"}
									colorScheme='pink'
									variant='outline'
									leftIcon={<BsTagFill />}
									onClick={openTaggingModal}
								>
									Tag People {photoTags.length > 0 ? `(${photoTags.length})` : ""}
								</Button>
							)}
						</Flex>

						{selectedFiles.length > 0 && (
							<HStack mt={4} spacing={3} overflowX={"auto"} pb={2}>
								{selectedFiles.map((fileUrl, index) => {
									const slideTagCount = photoTags.filter((t) => t.slideIdx === index).length;
									return (
										<Box
											key={index}
											position={"relative"}
											minW={"140px"}
											h={"140px"}
											borderRadius={"md"}
											overflow={"hidden"}
											border={"1px solid"}
											borderColor={"whiteAlpha.300"}
										>
											<Image src={fileUrl} alt={`Selected ${index + 1}`} w={"100%"} h={"100%"} objectFit={"cover"} />
											<CloseButton
												size={"sm"}
												bg={"blackAlpha.800"}
												color={"white"}
												position={"absolute"}
												top={1}
												right={1}
												onClick={() => removeSelectedImage(index)}
											/>
											<Box
												position={"absolute"}
												bottom={1}
												left={1}
												bg={"blackAlpha.700"}
												px={1.5}
												borderRadius={"sm"}
												fontSize={"10px"}
											>
												{index + 1}/{selectedFiles.length}
											</Box>
											{slideTagCount > 0 && (
												<Box
													position={"absolute"}
													bottom={1}
													right={1}
													bg={"pink.500"}
													color={"white"}
													px={1.5}
													borderRadius={"sm"}
													fontSize={"10px"}
													fontWeight={"bold"}
												>
													👤 {slideTagCount}
												</Box>
											)}
										</Box>
									);
								})}
							</HStack>
						)}
					</ModalBody>

					<ModalFooter>
						<Button mr={3} onClick={handlePostCreation} isLoading={isLoading}>
							Post
						</Button>
					</ModalFooter>
				</ModalContent>
			</Modal>

			{/* Interactive Tap-to-Tag Photo Modal */}
			<Modal isOpen={isTagModalOpen} onClose={() => setIsTagModalOpen(false)} isCentered size={"md"}>
				<ModalOverlay bg={"blackAlpha.850"} />
				<ModalContent bg={"gray.900"} color={"white"} border={"1px solid"} borderColor={"whiteAlpha.300"}>
					<ModalHeader fontSize={"md"}>Tap Photo to Tag People</ModalHeader>
					<ModalCloseButton />
					<ModalBody pb={5}>
						{selectedFiles.length > 1 && (
							<Flex gap={1.5} mb={3} justify={"center"}>
								{selectedFiles.map((_, idx) => (
									<Button
										key={idx}
										size={"xs"}
										colorScheme={tagSlideIdx === idx ? "pink" : "gray"}
										onClick={() => {
											setTagSlideIdx(idx);
											setPendingPin(null);
										}}
									>
										Photo {idx + 1}
									</Button>
								))}
							</Flex>
						)}

						<Box
							position={"relative"}
							borderRadius={"lg"}
							overflow={"hidden"}
							cursor={"crosshair"}
							onClick={handleTagCanvasClick}
							border={"1px solid"}
							borderColor={"whiteAlpha.300"}
						>
							<Image src={selectedFiles[tagSlideIdx]} w={"100%"} maxH={"340px"} objectFit={"contain"} bg={"black"} />

							{photoTags
								.filter((t) => t.slideIdx === tagSlideIdx)
								.map((tag) => (
									<Flex
										key={tag.uid}
										position={"absolute"}
										left={`${tag.x}%`}
										top={`${tag.y}%`}
										transform={"translate(-50%, -50%)"}
										bg={"blackAlpha.850"}
										color={"white"}
										border={"1px solid"}
										borderColor={"whiteAlpha.500"}
										px={2.5}
										py={1}
										borderRadius={"md"}
										fontSize={"xs"}
										fontWeight={"bold"}
										align={"center"}
										gap={1.5}
										onClick={(e) => {
											e.stopPropagation();
											removePhotoTag(tagSlideIdx, tag.uid);
										}}
										title='Click to remove tag'
									>
										<Text>@{tag.username}</Text>
										<Text color={"red.300"}>×</Text>
									</Flex>
								))}

							{pendingPin && (
								<Box
									position={"absolute"}
									left={`${pendingPin.x}%`}
									top={`${pendingPin.y}%`}
									transform={"translate(-50%, -50%)"}
									bg={"pink.500"}
									color={"white"}
									px={2}
									py={0.5}
									borderRadius={"full"}
									fontSize={"10px"}
									fontWeight={"bold"}
								>
									Who's this?
								</Box>
							)}
						</Box>

						{pendingPin ? (
							<Box mt={3} p={2.5} bg={"whiteAlpha.100"} borderRadius={"md"}>
								<Input
									size={"xs"}
									placeholder='Search friend to tag...'
									value={tagSearchQuery}
									onChange={(e) => setTagSearchQuery(e.target.value)}
									bg={"blackAlpha.600"}
									border={"none"}
									mb={2}
									autoFocus
								/>
								<VStack align={"stretch"} spacing={1} maxH={"120px"} overflowY={"auto"}>
									{filteredTagUsers.map((u) => (
										<Flex
											key={u.uid}
											p={1.5}
											borderRadius={"md"}
											cursor={"pointer"}
											align={"center"}
											gap={2}
											_hover={{ bg: "whiteAlpha.200" }}
											onClick={() => handleSelectTagUser(u)}
										>
											<Avatar src={u.profilePicURL} size={"xs"} />
											<Text fontSize={"xs"} fontWeight={"bold"}>{u.username}</Text>
											<Text fontSize={"10px"} color={"gray.400"}>{u.fullName}</Text>
										</Flex>
									))}
								</VStack>
							</Box>
						) : (
							<Text fontSize={"xs"} color={"gray.400"} textAlign={"center"} mt={3}>
								Tap anywhere on the photo to place a tag (tap an existing tag to remove it).
							</Text>
						)}

						<Button w={"full"} mt={4} size={"sm"} colorScheme='blue' onClick={() => setIsTagModalOpen(false)}>
							Done Tagging
						</Button>
					</ModalBody>
				</ModalContent>
			</Modal>
		</>
	);
};

export default CreatePost;

function useCreatePost() {
	const showToast = useShowToast();
	const [isLoading, setIsLoading] = useState(false);
	const authUser = useAuthStore((state) => state.user);
	const createPost = usePostStore((state) => state.createPost);
	const addPost = useUserProfileStore((state) => state.addPost);
	const userProfile = useUserProfileStore((state) => state.userProfile);
	const { pathname } = useLocation();

	const handleCreatePost = async (selectedFiles, caption, selectedSong, songStartSec, selectedCollab, photoTags = []) => {
		if (!authUser) {
			showToast("Error", "User is not authenticated", "error");
			return false;
		}

		if (isLoading) return false;
		if (!selectedFiles || selectedFiles.length === 0) {
			showToast("Error", "Please select at least one image", "error");
			return false;
		}

		setIsLoading(true);
		try {
			const compressedImageURLs = await Promise.all(
				selectedFiles.map((file) => compressImage(file, 700))
			);

			const newPost = {
				caption: caption,
				songURL: selectedSong?.url || "",
				songName: selectedSong?.name || "",
				songStartSec: songStartSec || 0,
				likes: [],
				comments: [],
				createdAt: Date.now(),
				createdBy: authUser.uid,
				collaborator: selectedCollab || null,
				collaboratorUid: selectedCollab?.uid || "",
				tags: photoTags,
				imageURL: compressedImageURLs[0],
				imageURLs: compressedImageURLs,
			};

			const postDocRef = await addDoc(collection(firestore, "posts"), newPost);
			const userDocRef = doc(firestore, "users", authUser.uid);

			await updateDoc(userDocRef, { posts: arrayUnion(postDocRef.id) });

			if (selectedCollab?.uid) {
				await updateDoc(doc(firestore, "users", selectedCollab.uid), {
					posts: arrayUnion(postDocRef.id),
					notifications: arrayUnion({
						id: `collab_${postDocRef.id}_${authUser.uid}_${Date.now()}`,
						type: "comment",
						fromUid: authUser.uid,
						fromUsername: authUser.username,
						fromProfilePic: authUser.profilePicURL || "",
						postImage: compressedImageURLs[0],
						commentText: "tagged you as a collaborator on a post 🤝",
						createdAt: Date.now(),
					}),
				}).catch(() => {});
			}

			// Notify tagged users
			const uniqueTaggedUids = [...new Set(photoTags.map((t) => t.uid))].filter((uid) => uid !== selectedCollab?.uid);
			for (const tUid of uniqueTaggedUids) {
				await updateDoc(doc(firestore, "users", tUid), {
					notifications: arrayUnion({
						id: `phototag_${postDocRef.id}_${authUser.uid}_${Date.now()}`,
						type: "comment",
						fromUid: authUser.uid,
						fromUsername: authUser.username,
						fromProfilePic: authUser.profilePicURL || "",
						postImage: compressedImageURLs[0],
						commentText: "tagged you in a photo 🏷️",
						createdAt: Date.now(),
					}),
				}).catch(() => {});
			}

			if (userProfile && userProfile.uid === authUser.uid) {
				createPost({ ...newPost, id: postDocRef.id });
			}

			if (pathname !== "/" && userProfile && (userProfile.uid === authUser.uid || userProfile.uid === selectedCollab?.uid)) {
				addPost({ ...newPost, id: postDocRef.id });
			}

			showToast("Success", "Post created successfully", "success");
			return true;
		} catch (error) {
			showToast("Error", error.message, "error");
			return false;
		} finally {
			setIsLoading(false);
		}
	};

	return { isLoading, handleCreatePost };
}
