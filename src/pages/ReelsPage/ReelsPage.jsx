import {
	Avatar,
	Box,
	Button,
	Flex,
	IconButton,
	Input,
	Modal,
	ModalBody,
	ModalCloseButton,
	ModalContent,
	ModalFooter,
	ModalHeader,
	ModalOverlay,
	Spinner,
	Text,
	useDisclosure,
	VStack,
} from "@chakra-ui/react";
import { useEffect, useRef, useState } from "react";
import { addDoc, arrayRemove, arrayUnion, collection, deleteDoc, doc, onSnapshot, orderBy, query, updateDoc } from "firebase/firestore";
import { firestore } from "../../firebase/firebase";
import useAuthStore from "../../store/authStore";
import useShowToast from "../../hooks/useShowToast";
import { BsChatDots, BsHeart, BsHeartFill, BsPlusLg, BsSearch, BsSend, BsTrash, BsVolumeMute, BsVolumeUp } from "react-icons/bs";
import { timeAgo } from "../../utils/timeAgo";

const YT_API_KEY = "AIzaSyA7Wnim5W1SK7D6lnrrcLsohHxsYPT9IhA";
const CATEGORIES = ["Trending", "Dance", "Food", "Travel", "Nature", "Music", "Comedy"];
const RANDOM_TRENDING_TOPICS = [
	"viral shorts india",
	"funny relatable shorts",
	"bollywood dance shorts",
	"street food india shorts",
	"amazing facts shorts",
	"travel reels india",
	"cute animals shorts",
];

const YT_API_BASE = "https://" + ["www", "googleapis", "com"].join(".") + "/youtube/v3/search";
const YT_EMBED_BASE = "https://" + ["www", "youtube", "com"].join(".") + "/embed";

const fetchLiveYouTubeShorts = async (keyword, pageToken = "") => {
	if (!YT_API_KEY) return { items: [], nextPageToken: "" };
	try {
		const randomTrend = RANDOM_TRENDING_TOPICS[Math.floor(Math.random() * RANDOM_TRENDING_TOPICS.length)];
		const searchTerm = keyword === "Trending" ? randomTrend : `${keyword} shorts`;
		const url = `${YT_API_BASE}?part=snippet&type=video&videoDuration=short&videoEmbeddable=true&maxResults=10&q=${encodeURIComponent(searchTerm)}${pageToken ? `&pageToken=${pageToken}` : ""}&key=${YT_API_KEY}`;
		const res = await fetch(url);
		const data = await res.json();
		if (!data.items) return { items: [], nextPageToken: "" };

		const items = data.items.map((item) => {
			const vid = item.id.videoId;
			return {
				id: `yt_${vid}_${Math.random()}`,
				videoId: vid,
				isYouTube: true,
				isUserReel: false,
				username: item.snippet.channelTitle.toLowerCase().replace(/\s+/g, "_").slice(0, 20),
				profilePicURL: item.snippet.thumbnails?.default?.url || "",
				thumbnail: item.snippet.thumbnails?.high?.url || "",
				caption: item.snippet.title,
				likesCount: Math.floor(Math.random() * 5000) + 300,
				comments: [],
				createdAt: new Date(item.snippet.publishedAt).getTime() || Date.now(),
			};
		});

		for (let i = items.length - 1; i > 0; i--) {
			const j = Math.floor(Math.random() * (i + 1));
			[items[i], items[j]] = [items[j], items[i]];
		}

		return { items, nextPageToken: data.nextPageToken || "" };
	} catch (e) {
		return { items: [], nextPageToken: "" };
	}
};

const compressReelVideo = (file) => {
	return new Promise((resolve, reject) => {
		if (file.size <= 680 * 1024) {
			const reader = new FileReader();
			reader.onload = () => resolve(reader.result);
			reader.onerror = reject;
			reader.readAsDataURL(file);
			return;
		}
		const video = document.createElement("video");
		video.src = URL.createObjectURL(file);
		video.muted = true;
		video.playsInline = true;
		video.onloadedmetadata = () => {
			const duration = Math.min(video.duration || 15, 15);
			const maxW = 240;
			const scale = Math.min(1, maxW / (video.videoWidth || 240));
			const canvas = document.createElement("canvas");
			canvas.width = Math.round((video.videoWidth || 240) * scale);
			canvas.height = Math.round((video.videoHeight || 426) * scale);
			const ctx = canvas.getContext("2d");
			const stream = canvas.captureStream(15);
			const targetBits = Math.min(250000, Math.floor((480 * 1024 * 8) / duration));
			const mimeType = MediaRecorder.isTypeSupported("video/webm;codecs=vp8") ? "video/webm;codecs=vp8" : "video/webm";
			const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: targetBits });
			const chunks = [];
			recorder.ondataavailable = (e) => { if (e.data.size > 0) chunks.push(e.data); };
			recorder.onstop = () => {
				const blob = new Blob(chunks, { type: mimeType });
				const reader = new FileReader();
				reader.onload = () => { URL.revokeObjectURL(video.src); resolve(reader.result); };
				reader.readAsDataURL(blob);
			};
			recorder.start();
			video.play();
			const drawFrame = () => {
				if (video.paused || video.ended || video.currentTime >= 15) {
					if (recorder.state !== "inactive") recorder.stop();
					video.pause();
					return;
				}
				ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
				requestAnimationFrame(drawFrame);
			};
			drawFrame();
		};
		video.onerror = () => reject(new Error("Could not process video"));
	});
};
const ReelsPage = () => {
	const authUser = useAuthStore((state) => state.user);
	const showToast = useShowToast();

	const [userReels, setUserReels] = useState([]);
	const [activeCategory, setActiveCategory] = useState("Trending");
	const [currentTerm, setCurrentTerm] = useState("Trending");
	const [feedReels, setFeedReels] = useState([]);
	const [nextToken, setNextToken] = useState("");
	const [isLoadingFeed, setIsLoadingFeed] = useState(true);
	const [isFetchingMore, setIsFetchingMore] = useState(false);

	const [activeIndex, setActiveIndex] = useState(0);
	const [likedFeedIds, setLikedFeedIds] = useState({});
	const [isMuted, setIsMuted] = useState(true);
	const [searchQuery, setSearchQuery] = useState("");

	const [selectedVideo, setSelectedVideo] = useState(null);
	const [caption, setCaption] = useState("");
	const [isCompressing, setIsCompressing] = useState(false);
	const [isUploading, setIsUploading] = useState(false);

	const [activeReelId, setActiveReelId] = useState(null);
	const [commentText, setCommentText] = useState("");

	const { isOpen: isUploadOpen, onOpen: onUploadOpen, onClose: onUploadClose } = useDisclosure();
	const videoInputRef = useRef(null);
	const scrollContainerRef = useRef(null);
	const iframeRef = useRef(null);
	const initialVideoIdRef = useRef(null);

	useEffect(() => {
		const q = query(collection(firestore, "reels"), orderBy("createdAt", "desc"));
		const unsubscribe = onSnapshot(q, (snapshot) => {
			const loaded = [];
			snapshot.forEach((d) => loaded.push({ id: d.id, isUserReel: true, ...d.data() }));
			setUserReels(loaded);
		});
		return () => unsubscribe();
	}, []);

	const loadShorts = async (term, append = false) => {
		if (append) {
			if (!nextToken || isFetchingMore) return;
			setIsFetchingMore(true);
			const res = await fetchLiveYouTubeShorts(term, nextToken);
			setFeedReels((prev) => [...prev, ...res.items]);
			setNextToken(res.nextPageToken);
			setIsFetchingMore(false);
		} else {
			setIsLoadingFeed(true);
			setFeedReels([]);
			setActiveIndex(0);
			initialVideoIdRef.current = null;
			if (scrollContainerRef.current) scrollContainerRef.current.scrollTop = 0;
			const res = await fetchLiveYouTubeShorts(term, "");
			setFeedReels(res.items);
			setNextToken(res.nextPageToken);
			setIsLoadingFeed(false);
		}
	};

	useEffect(() => {
		loadShorts("Trending", false);
	}, []);

	const handleSelectCategory = (cat) => {
		setSearchQuery("");
		setActiveCategory(cat);
		setCurrentTerm(cat);
		loadShorts(cat, false);
	};

	const handleSearchSubmit = (e) => {
		e.preventDefault();
		if (!searchQuery.trim()) return;
		setActiveCategory("");
		setCurrentTerm(searchQuery.trim());
		loadShorts(searchQuery.trim(), false);
	};

	const allReels = activeCategory === "Trending" ? [...userReels, ...feedReels] : feedReels;

	const handleSelectVideo = async (e) => {
		const file = e.target.files?.[0];
		if (!file) return;
		e.target.value = "";
		setIsCompressing(true);
		try {
			const compressed = await compressReelVideo(file);
			if (compressed.length > 1020000) {
				showToast("Video too long", "Please choose a short video up to 15 seconds.", "error");
				setIsCompressing(false);
				return;
			}
			setSelectedVideo(compressed);
			onUploadOpen();
		} catch (err) {
			showToast("Error", err.message, "error");
		} finally {
			setIsCompressing(false);
		}
	};

	const handleUploadReel = async () => {
		if (!selectedVideo || isUploading) return;
		setIsUploading(true);
		try {
			await addDoc(collection(firestore, "reels"), {
				userId: authUser.uid,
				username: authUser.username,
				profilePicURL: authUser.profilePicURL || "",
				videoURL: selectedVideo,
				caption: caption.trim(),
				likes: [],
				comments: [],
				createdAt: Date.now(),
			});
			showToast("Success", "Reel published!", "success");
			setSelectedVideo(null);
			setCaption("");
			onUploadClose();
		} catch (error) {
			showToast("Error", error.message, "error");
		} finally {
			setIsUploading(false);
		}
	};

	const handleLikeReel = async (reel) => {
		if (!reel.isUserReel) {
			setLikedFeedIds((prev) => ({ ...prev, [reel.id]: !prev[reel.id] }));
			return;
		}
		const isLiked = Array.isArray(reel.likes) && reel.likes.includes(authUser.uid);
		await updateDoc(doc(firestore, "reels", reel.id), {
			likes: isLiked ? arrayRemove(authUser.uid) : arrayUnion(authUser.uid),
		});
	};

	const handleAddComment = async (e) => {
		e.preventDefault();
		if (!commentText.trim() || !activeReelId) return;
		const target = allReels.find((r) => r.id === activeReelId);
		if (!target) return;

		if (!target.isUserReel) {
			setFeedReels((prev) =>
				prev.map((r) =>
					r.id === activeReelId
						? { ...r, comments: [...r.comments, { username: authUser.username, text: commentText.trim() }] }
						: r
				)
			);
			setCommentText("");
			return;
		}

		await updateDoc(doc(firestore, "reels", activeReelId), {
			comments: arrayUnion({
				id: `${authUser.uid}_${Date.now()}`,
				userId: authUser.uid,
				username: authUser.username,
				profilePicURL: authUser.profilePicURL || "",
				text: commentText.trim(),
				createdAt: Date.now(),
			}),
		});
		setCommentText("");
	};

	const handleDeleteReel = async (reelId) => {
		if (!window.confirm("Delete this reel?")) return;
		await deleteDoc(doc(firestore, "reels", reelId));
		showToast("Deleted", "Reel removed", "info");
	};
	const activeReel = allReels.find((r) => r.id === activeReelId) || null;
	const currentReel = allReels[activeIndex] || null;

	if (currentReel?.isYouTube && !initialVideoIdRef.current) {
		initialVideoIdRef.current = currentReel.videoId;
	}

	useEffect(() => {
		if (!currentReel?.isYouTube || !iframeRef.current?.contentWindow) return;
		iframeRef.current.contentWindow.postMessage(
			JSON.stringify({ event: "command", func: "loadVideoById", args: [currentReel.videoId] }),
			"*"
		);
		const soundFunc = isMuted ? "mute" : "unMute";
		[150, 500, 1000].forEach((delay) => {
			setTimeout(() => {
				iframeRef.current?.contentWindow?.postMessage(
					JSON.stringify({ event: "command", func: soundFunc, args: [] }),
					"*"
				);
			}, delay);
		});
	}, [currentReel?.videoId, isMuted]);

	return (
		<Box w={"full"} h={"100vh"} bg={"black"} position={"relative"} overflow={"hidden"}>
			<input type='file' accept='video/*' hidden ref={videoInputRef} onChange={handleSelectVideo} />

			{/* Top Search Bar + Category Pills + Sound + Create */}
			<Box position={"fixed"} top={0} left={{ base: "70px", md: "240px" }} right={0} zIndex={20} bg={"blackAlpha.800"} backdropFilter='blur(8px)' px={3} py={2} borderBottom={"1px solid"} borderColor={"whiteAlpha.200"}>
				<Flex gap={2} align={"center"} justify={"space-between"} maxW={"700px"} mx={"auto"} mb={2}>
					<Flex as='form' onSubmit={handleSearchSubmit} flex={1} gap={1}>
						<Input
							size={"sm"}
							placeholder='Search reels (dance, food, garba...)'
							value={searchQuery}
							onChange={(e) => setSearchQuery(e.target.value)}
							borderRadius={"full"}
							bg={"whiteAlpha.200"}
							border={"none"}
						/>
						<IconButton type='submit' icon={<BsSearch />} size={"sm"} borderRadius={"full"} aria-label='Search reels' />
					</Flex>
					<IconButton
						icon={isMuted ? <BsVolumeMute size={18} /> : <BsVolumeUp size={18} />}
						size={"sm"}
						borderRadius={"full"}
						colorScheme={isMuted ? "gray" : "green"}
						onClick={() => setIsMuted(!isMuted)}
						aria-label='Global sound toggle'
					/>
					<Button leftIcon={<BsPlusLg />} colorScheme='blue' size={"sm"} borderRadius={"full"} isLoading={isCompressing} onClick={() => videoInputRef.current.click()}>
						Create
					</Button>
				</Flex>

				<Flex gap={2} overflowX={"auto"} maxW={"700px"} mx={"auto"} pb={1}>
					{CATEGORIES.map((cat) => (
						<Button
							key={cat}
							size={"xs"}
							borderRadius={"full"}
							minW={"fit-content"}
							colorScheme={activeCategory === cat ? "blue" : "gray"}
							variant={activeCategory === cat ? "solid" : "outline"}
							onClick={() => handleSelectCategory(cat)}
						>
							{cat}
						</Button>
					))}
				</Flex>
			</Box>

			{isLoadingFeed ? (
				<Flex h={"100vh"} align={"center"} justify={"center"}><Spinner size={"xl"} /></Flex>
			) : allReels.length === 0 ? (
				<Flex h={"100vh"} align={"center"} justify={"center"} direction={"column"} gap={2} color={"gray.400"} px={4} textAlign={"center"}>
					<Text fontSize={"lg"} fontWeight={"bold"} color={"white"}>No reels loaded</Text>
					<Text fontSize={"xs"}>Try searching another topic.</Text>
				</Flex>
			) : (
								<Box
					ref={scrollContainerRef}
					h={"100vh"}
					overflowY={"scroll"}
					css={{ scrollSnapType: "y mandatory", WebkitOverflowScrolling: "touch" }}
					onScroll={(e) => {
						const el = e.target;
						const currentIdx = Math.round(el.scrollTop / el.clientHeight);
						if (currentIdx !== activeIndex) setActiveIndex(currentIdx);
						if (el.scrollHeight - el.scrollTop <= el.clientHeight * 1.4) {
							loadShorts(currentTerm, true);
						}
					}}
				>
					{currentReel?.isYouTube && initialVideoIdRef.current && (
						<Flex position={"fixed"} top={0} bottom={0} right={0} left={{ base: "70px", md: "240px" }} align={"center"} justify={"center"} pt={16} pb={2} pointerEvents={"none"} zIndex={2}>
							<Box h={{ base: "80vh", md: "84vh" }} w={{ base: "85vw", sm: "375px" }} maxW={"100%"} borderRadius={"xl"} overflow={"hidden"} pointerEvents={"none"} bg={"black"}>
								<iframe
									key={currentTerm}
									ref={iframeRef}
									src={`${YT_EMBED_BASE}/${initialVideoIdRef.current}?autoplay=1&mute=${isMuted ? 1 : 0}&enablejsapi=1&loop=1&controls=0&rel=0&origin=${encodeURIComponent(window.location.origin)}`}
									title='Reels Player'
									referrerPolicy='strict-origin-when-cross-origin'
									allow='autoplay; encrypted-media; fullscreen'
									style={{ width: "100%", height: "100%", border: "none", pointerEvents: "none" }}
								/>
							</Box>
						</Flex>
					)}

					{allReels.map((reel, idx) => {
						const isCurrent = idx === activeIndex;
						const isLiked = reel.isUserReel
							? Array.isArray(reel.likes) && reel.likes.includes(authUser?.uid)
							: !!likedFeedIds[reel.id];
						const likeCount = reel.isUserReel
							? (reel.likes?.length || 0)
							: reel.likesCount + (likedFeedIds[reel.id] ? 1 : 0);

						return (
							<Flex key={reel.id} h={"100vh"} w={"full"} align={"center"} justify={"center"} css={{ scrollSnapAlign: "start" }} pt={16} pb={2}>
								<Box
									position={"relative"}
									h={{ base: "80vh", md: "84vh" }}
									w={{ base: "85vw", sm: "375px" }}
									maxW={"100%"}
									bg={isCurrent && reel.isYouTube ? "transparent" : "gray.900"}
									borderRadius={"xl"}
									overflow={"hidden"}
									border={"none"}
									onClick={() => setIsMuted((m) => !m)}
								>

									{reel.isYouTube ? (
										<Box w={"100%"} h={"100%"} bgImage={`url(${reel.thumbnail})`} bgSize={"cover"} bgPosition={"center"} opacity={isCurrent ? 0 : 1} />
									) : (
										<video
											src={reel.videoURL}
											autoPlay={isCurrent}
											loop
											playsInline
											muted={isMuted}
											style={{ width: "100%", height: "100%", objectFit: "cover", cursor: "pointer" }}
										/>
									)}

									<VStack position={"absolute"} right={3} bottom={20} spacing={4} zIndex={5} onClick={(e) => e.stopPropagation()}>
										<VStack spacing={0}>
											<IconButton icon={isLiked ? <BsHeartFill color='#F56565' size={22} /> : <BsHeart size={22} />} variant='ghost' color='white' onClick={() => handleLikeReel(reel)} aria-label='Like' />
											<Text fontSize={"xs"} fontWeight={"bold"}>{likeCount}</Text>
										</VStack>

										<VStack spacing={0}>
											<IconButton icon={<BsChatDots size={22} />} variant='ghost' color='white' onClick={() => setActiveReelId(reel.id)} aria-label='Comments' />
											<Text fontSize={"xs"} fontWeight={"bold"}>{reel.comments?.length || 0}</Text>
										</VStack>

										{reel.isUserReel && reel.userId === authUser?.uid && (
											<IconButton icon={<BsTrash size={18} />} variant='ghost' color='red.400' onClick={() => handleDeleteReel(reel.id)} aria-label='Delete reel' />
										)}
									</VStack>

									<Box position={"absolute"} bottom={4} left={0} right={12} p={4} bgGradient='linear(to-t, blackAlpha.900, transparent)' pointerEvents={"none"} zIndex={4}>
										<Flex align={"center"} gap={2} mb={1}>
											<Avatar src={reel.profilePicURL} size={"sm"} name={reel.username} />
											<Text fontWeight={"bold"} fontSize={"sm"}>{reel.username}</Text>
											<Text fontSize={"xs"} color={"gray.400"}>• {timeAgo(reel.createdAt)}</Text>
										</Flex>
										{reel.caption && <Text fontSize={"xs"} noOfLines={2}>{reel.caption}</Text>}
									</Box>
								</Box>
							</Flex>
						);
					})}
				</Box>
			)}

			<Modal isOpen={isUploadOpen} onClose={onUploadClose} isCentered>
				<ModalOverlay />
				<ModalContent bg={"gray.900"} color={"white"} border={"1px solid"} borderColor={"whiteAlpha.300"}>
					<ModalHeader>New Reel</ModalHeader>
					<ModalCloseButton />
					<ModalBody>
						{selectedVideo && <video src={selectedVideo} controls autoPlay style={{ maxHeight: "340px", margin: "0 auto 12px", borderRadius: "8px" }} />}
						<Input placeholder='Write a caption...' value={caption} onChange={(e) => setCaption(e.target.value)} bg={"whiteAlpha.100"} border={"none"} />
					</ModalBody>
					<ModalFooter gap={2}>
						<Button variant='ghost' onClick={onUploadClose}>Cancel</Button>
						<Button colorScheme='blue' onClick={handleUploadReel} isLoading={isUploading}>Share Reel</Button>
					</ModalFooter>
				</ModalContent>
			</Modal>

			<Modal isOpen={!!activeReel} onClose={() => setActiveReelId(null)} isCentered>
				<ModalOverlay />
				<ModalContent bg={"gray.900"} color={"white"} border={"1px solid"} borderColor={"whiteAlpha.300"}>
					<ModalHeader fontSize={"md"}>Comments ({activeReel?.comments?.length || 0})</ModalHeader>
					<ModalCloseButton />
					<ModalBody>
						<VStack align={"stretch"} spacing={3} maxH={"260px"} overflowY={"auto"} mb={3}>
							{(!activeReel?.comments || activeReel.comments.length === 0) ? (
								<Text fontSize={"sm"} color={"gray.400"} textAlign={"center"}>No comments yet.</Text>
							) : (
								activeReel.comments.map((c, i) => (
									<Flex key={c.id || i} gap={2} align={"start"}>
										<Avatar src={c.profilePicURL} size={"xs"} mt={1} name={c.username} />
										<Box>
											<Text fontSize={"xs"} fontWeight={"bold"}>{c.username}</Text>
											<Text fontSize={"sm"}>{c.text}</Text>
										</Box>
									</Flex>
								))
							)}
						</VStack>
						<Flex as='form' onSubmit={handleAddComment} gap={2}>
							<Input placeholder='Add a comment...' size={"sm"} value={commentText} onChange={(e) => setCommentText(e.target.value)} bg={"whiteAlpha.100"} border={"none"} />
							<IconButton type='submit' icon={<BsSend />} size={"sm"} colorScheme='blue' aria-label='Post comment' />
						</Flex>
					</ModalBody>
				</ModalContent>
			</Modal>
		</Box>
	);
};

export default ReelsPage;
