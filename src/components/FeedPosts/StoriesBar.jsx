import {
	Avatar,
	Badge,
	Box,
	Button,
	Flex,
	IconButton,
	Image,
	Input,
	Modal,
	ModalCloseButton,
	ModalContent,
	ModalOverlay,
	Progress,
	Text,
	useDisclosure,
	VStack,
} from "@chakra-ui/react";
import { useEffect, useRef, useState } from "react";
import { addDoc, arrayRemove, arrayUnion, collection, deleteDoc, doc, getDocs, onSnapshot, query, setDoc, updateDoc, where } from "firebase/firestore";
import { firestore } from "../../firebase/firebase";
import useAuthStore from "../../store/authStore";
import useShowToast from "../../hooks/useShowToast";
import { BsChevronLeft, BsChevronRight, BsEye, BsHeart, BsHeartFill, BsMusicNoteBeamed, BsPlus, BsRepeat, BsSend, BsTrash, BsVolumeMute, BsVolumeUp } from "react-icons/bs";

import { timeAgo } from "../../utils/timeAgo";
import StoryCreatorModal, { DEFAULT_POS, FONT_STYLES, formatCountdown, STORY_FILTERS, StoryMediaRenderer, TEXT_EFFECTS } from "./StoryCreatorModal";


const compressStoryImage = (dataUrl, maxWidth = 720) => {
	return new Promise((resolve) => {
		const img = new window.Image();
		img.src = dataUrl;
		img.onload = () => {
			const canvas = document.createElement("canvas");
			const scale = Math.min(1, maxWidth / img.width);
			canvas.width = img.width * scale;
			canvas.height = img.height * scale;
			canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
			resolve(canvas.toDataURL("image/jpeg", 0.72));
		};
	});
};

const compressStoryVideo = (file) => {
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

const QUICK_REACTIONS = ["😍", "🔥", "😂", "👏", "😢", "❤️"];

const StoriesBar = () => {
	const authUser = useAuthStore((state) => state.user);
	const showToast = useShowToast();

	const [groupedStories, setGroupedStories] = useState([]);
	const [selectedMedia, setSelectedMedia] = useState(null);
	const [isCompressing, setIsCompressing] = useState(false);
	const [isReplying, setIsReplying] = useState(false);

	const [activeGroupIdx, setActiveGroupIdx] = useState(null);
	const [activeStoryIdx, setActiveStoryIdx] = useState(0);
	const [progress, setProgress] = useState(0);
	const [replyText, setReplyText] = useState("");
	const [questionAnswer, setQuestionAnswer] = useState("");
	const [, setClockTick] = useState(0);
	const [viewerSongSec, setViewerSongSec] = useState(0);
	const [viewersList, setViewersList] = useState([]);
	const [showViewers, setShowViewers] = useState(false);
	const [isMuted, setIsMuted] = useState(false);
	const [floatingEmoji, setFloatingEmoji] = useState(null);

	const handleOpenViewers = async () => {
		if (!activeStory?.views?.length) {
			setViewersList([]);
			setShowViewers(true);
			return;
		}
		try {
			const q = query(collection(firestore, "users"), where("uid", "in", activeStory.views.slice(0, 30)));
			const snap = await getDocs(q);
			const list = [];
			snap.forEach((d) => list.push(d.data()));
			setViewersList(list);
			setShowViewers(true);
		} catch (e) {
			setShowViewers(true);
		}
	};

	const { isOpen: isAddOpen, onOpen: onAddOpen, onClose: onAddClose } = useDisclosure();
	const fileInputRef = useRef(null);
	const viewerAudioRef = useRef(null);

	const [isCameraOpen, setIsCameraOpen] = useState(false);
	const [camFilterIdx, setCamFilterIdx] = useState(0);
	const liveVideoRef = useRef(null);
	const camStreamRef = useRef(null);

	const openLiveCamera = async () => {
		try {
			const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user" }, audio: false });
			camStreamRef.current = stream;
			setIsCameraOpen(true);
			setTimeout(() => {
				if (liveVideoRef.current) liveVideoRef.current.srcObject = stream;
			}, 150);
		} catch (e) {
			showToast("Camera Error", "Please allow camera permission in browser.", "error");
		}
	};

	const closeLiveCamera = () => {
		if (camStreamRef.current) {
			camStreamRef.current.getTracks().forEach((t) => t.stop());
			camStreamRef.current = null;
		}
		setIsCameraOpen(false);
	};

	const captureLiveSnap = async () => {
		const video = liveVideoRef.current;
		if (!video) return;
		const canvas = document.createElement("canvas");
		canvas.width = video.videoWidth || 720;
		canvas.height = video.videoHeight || 1280;
		const ctx = canvas.getContext("2d");
		ctx.filter = STORY_FILTERS[camFilterIdx]?.css || "none";
		ctx.translate(canvas.width, 0);
		ctx.scale(-1, 1);
		ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
		const snapDataUrl = await compressStoryImage(canvas.toDataURL("image/jpeg", 0.8), 720);
		closeLiveCamera();
		setSelectedMedia({ url: snapDataUrl, type: "image" });
		onAddOpen();
	};

		useEffect(() => {
		if (!authUser) return;
		let allUsersMap = {};
		let latestStoriesDocs = new Array();

				const rebuildStories = () => {
			const blockedList = Array.isArray(authUser.blockedUsers) ? authUser.blockedUsers : [];
			const cutoff = Date.now() - 24 * 60 * 60 * 1000;
			const followingList = Array.isArray(authUser.following) ? authUser.following : new Array();
			const allowedIds = [authUser.uid, ...followingList];
			const byUser = {};

			latestStoriesDocs.forEach((data) => {
				if ((data.createdAt || 0) <= cutoff || !allowedIds.includes(data.userId)) return;
				if (blockedList.includes(data.userId)) return;

				if (data.userId !== authUser.uid) {
					const creator = allUsersMap[data.userId];
					const sp = creator?.storyPrivacy;
					if (sp?.mode === "hide" && Array.isArray(sp.hiddenFrom) && sp.hiddenFrom.includes(authUser.uid)) {
						return;
					}
					if (sp?.mode === "only" && (!Array.isArray(sp.onlyShareWith) || !sp.onlyShareWith.includes(authUser.uid))) {
						return;
					}
				}

				if (!byUser[data.userId]) {
					byUser[data.userId] = { userId: data.userId, username: data.username, profilePicURL: data.profilePicURL || "", stories: new Array() };
				}
				byUser[data.userId].stories.push(data);
			});

			const groups = Object.values(byUser).map((g) => {
				g.stories.sort((a, b) => a.createdAt - b.createdAt);
				return g;
			});
			groups.sort((a, b) => (a.userId === authUser.uid ? -1 : b.userId === authUser.uid ? 1 : 0));
			setGroupedStories(groups);
		};

		const unsubUsers = onSnapshot(collection(firestore, "users"), (uSnap) => {
			const map = {};
			uSnap.forEach((uDoc) => {
				map[uDoc.id] = uDoc.data();
			});
			allUsersMap = map;
			rebuildStories();
		});

		const q = query(collection(firestore, "stories"));
		const unsubscribe = onSnapshot(q, (snapshot) => {
			const docsArr = new Array();
			snapshot.forEach((d) => docsArr.push({ id: d.id, ...d.data() }));
			latestStoriesDocs = docsArr;
			rebuildStories();
		});

		return () => {
			unsubUsers();
			unsubscribe();
		};
	}, [authUser]);


	const activeGroup = activeGroupIdx !== null ? groupedStories[activeGroupIdx] : null;
	const activeStory = activeGroup ? activeGroup.stories[activeStoryIdx] : null;

		useEffect(() => {
		if (!activeStory?.songURL && !activeStory?.songYoutubeId) return;
		const start = activeStory.songStartSec || 0;
		const clipLen = activeStory.songClipLen || 15;
		setViewerSongSec(start);

		const audio = viewerAudioRef.current;
		if (audio) {
			audio.currentTime = start;
			audio.muted = isMuted;
			audio.play().catch(() => {
				audio.muted = true;
				setIsMuted(true);
				audio.play().catch(() => {});
			});
		}

				const ticker = setInterval(() => {
			if (audio && !audio.paused) {
				if (audio.currentTime < start - 0.2 || audio.currentTime >= start + clipLen) {
					audio.currentTime = start;
				}
				setViewerSongSec(audio.currentTime);
			} else {
				setViewerSongSec((prev) => {
					const next = prev + 0.15;
					return next >= start + clipLen ? start : next;
				});
			}
		}, 150);


		return () => clearInterval(ticker);
	}, [activeStory?.id]);

	useEffect(() => {
		if (!activeStory || !authUser) return;
		setProgress(0);
		if (activeStory.userId !== authUser.uid && !activeStory.views?.includes(authUser.uid)) {
			updateDoc(doc(firestore, "stories", activeStory.id), { views: arrayUnion(authUser.uid) }).catch(() => {});
		}
		if (replyText.trim().length > 0 || questionAnswer.trim().length > 0) return;
				const step = activeStory.mediaType === "video" || activeStory.songURL || activeStory.songYoutubeId ? 0.67 : 2;

		const timer = setInterval(() => {
			setProgress((prev) => {
				if (prev >= 100) { handleNextStory(); setShowViewers(false); return 0; }
				return prev + step;
			});
		}, 100);
		return () => clearInterval(timer);
	}, [activeGroupIdx, activeStoryIdx, groupedStories.length, replyText, questionAnswer]);

	const handleNextStory = () => {
		if (!activeGroup) return;
		setReplyText(""); setQuestionAnswer("");
		if (activeStoryIdx < activeGroup.stories.length - 1) setActiveStoryIdx((prev) => prev + 1);
		else if (activeGroupIdx < groupedStories.length - 1) { setActiveGroupIdx((prev) => prev + 1); setActiveStoryIdx(0); }
		else { setActiveGroupIdx(null); setActiveStoryIdx(0); }
	};

	const handlePrevStory = () => {
		setReplyText(""); setQuestionAnswer("");
		if (activeStoryIdx > 0) setActiveStoryIdx((prev) => prev - 1);
		else if (activeGroupIdx > 0) {
			const prevGroup = groupedStories[activeGroupIdx - 1];
			setActiveGroupIdx((prev) => prev - 1);
			setActiveStoryIdx(prevGroup.stories.length - 1);
			setShowViewers(false);
		}
	};

	const handleSelectMedia = async (e) => {
		const file = e.target.files?.[0];
		if (!file) return;
		e.target.value = "";
		if (file.type.startsWith("video/")) {
			setIsCompressing(true);
			showToast("Optimizing video", "Compressing your video...", "info");
			try {
				const compressedVideo = await compressStoryVideo(file);
				if (compressedVideo.length > 1020000) {
					showToast("Video too long", "Please choose a video up to 15 seconds.", "error");
					setIsCompressing(false);
					return;
				}
				setSelectedMedia({ url: compressedVideo, type: "video" });
				onAddOpen();
			} catch (err) { showToast("Error", err.message, "error"); }
			finally { setIsCompressing(false); }
		} else {
			const reader = new FileReader();
			reader.onload = async () => {
				const compressed = await compressStoryImage(reader.result, 720);
				setSelectedMedia({ url: compressed, type: "image" });
				onAddOpen();
			};
			reader.readAsDataURL(file);
		}
	};

	const handleReshareStory = async (story) => {
		if (!story || !authUser) return;
		try {
			await addDoc(collection(firestore, "stories"), {
				userId: authUser.uid, username: authUser.username, profilePicURL: authUser.profilePicURL || "",
				imageURL: story.imageURL, mediaType: story.mediaType, filterCss: story.filterCss || "none", filterIdx: story.filterIdx || 0,
				songURL: story.songURL || "", songName: story.songName || "", songStartSec: story.songStartSec || 0, musicStyle: 3, showMusicBadge: true,
				caption: `🔁 @${story.username}: ${story.caption || ""}`, fontIdx: story.fontIdx || 0, textColor: story.textColor || "#FFFFFF", textBgMode: 1,
				hashtag: story.hashtag || "", gifURL: story.gifURL || "", pos: story.pos || DEFAULT_POS,
				createdAt: Date.now(), views: [], likes: [],
			});
			await updateDoc(doc(firestore, "users", story.userId), {
				notifications: arrayUnion({
					id: `storyreshare_${story.id}_${authUser.uid}_${Date.now()}`, type: "comment",
					fromUid: authUser.uid, fromUsername: authUser.username, fromProfilePic: authUser.profilePicURL || "",
					postImage: story.mediaType === "image" ? story.imageURL : "",
					commentText: "added your story to their story 🔁", createdAt: Date.now(),
				}),
			}).catch(() => {});
			showToast("Shared!", "Added to your story!", "success");
		} catch (e) { showToast("Error", e.message, "error"); }
	};

	const handleVotePoll = async (choice) => {
		if (!activeStory || !authUser) return;
		const storyRef = doc(firestore, "stories", activeStory.id);
		if (choice === "yes") await updateDoc(storyRef, { pollYes: arrayUnion(authUser.uid), pollNo: arrayRemove(authUser.uid) });
		else await updateDoc(storyRef, { pollNo: arrayUnion(authUser.uid), pollYes: arrayRemove(authUser.uid) });
	};
	const handleVoteQuiz = async (optionIdx) => {
		if (!activeStory?.quiz || !authUser || activeStory.quiz.votes?.[authUser.uid] !== undefined) return;
		await updateDoc(doc(firestore, "stories", activeStory.id), { [`quiz.votes.${authUser.uid}`]: optionIdx });
	};

	const handleLikeStory = async () => {
		if (!activeStory || !authUser) return;
		const likes = Array.isArray(activeStory.likes) ? activeStory.likes : [];
		const isLiked = likes.includes(authUser.uid);
		try {
			await updateDoc(doc(firestore, "stories", activeStory.id), { likes: isLiked ? arrayRemove(authUser.uid) : arrayUnion(authUser.uid) });
			if (!isLiked && activeStory.userId !== authUser.uid) {
				await updateDoc(doc(firestore, "users", activeStory.userId), {
					notifications: arrayUnion({
						id: `storylike_${activeStory.id}_${authUser.uid}_${Date.now()}`, type: "like",
						fromUid: authUser.uid, fromUsername: authUser.username, fromProfilePic: authUser.profilePicURL || "",
						postImage: activeStory.mediaType === "image" ? activeStory.imageURL : "", createdAt: Date.now(),
					}),
				});
			}
		} catch (e) { console.error(e); }
	};

	const handleQuickReaction = async (emoji) => {
		if (!activeStory || !authUser || isReplying) return;
		setFloatingEmoji(emoji);
		setTimeout(() => setFloatingEmoji(null), 1100);
		setIsReplying(true);
		const convId = authUser.uid < activeStory.userId ? `${authUser.uid}_${activeStory.userId}` : `${activeStory.userId}_${authUser.uid}`;
		try {
			await setDoc(doc(firestore, "conversations", convId), {
				participants: [authUser.uid, activeStory.userId],
				lastMessage: `Reacted ${emoji} to story`,
				updatedAt: Date.now(),
				unreadBy: arrayUnion(activeStory.userId),
			}, { merge: true });
			await addDoc(collection(firestore, "conversations", convId, "messages"), {
				senderId: authUser.uid,
				text: `Reacted ${emoji} to your story`,
				attachment: activeStory.mediaType === "image" ? { type: "image", url: activeStory.imageURL, name: "Story" } : null,
				createdAt: Date.now(),
				seen: false,
			});
			await updateDoc(doc(firestore, "users", activeStory.userId), {
				notifications: arrayUnion({
					id: `storyreact_${activeStory.id}_${authUser.uid}_${Date.now()}`,
					type: "comment",
					fromUid: authUser.uid,
					fromUsername: authUser.username,
					fromProfilePic: authUser.profilePicURL || "",
					postImage: activeStory.mediaType === "image" ? activeStory.imageURL : "",
					commentText: `reacted ${emoji} to your story`,
					createdAt: Date.now(),
				}),
			});
		} catch (error) {
			showToast("Error", error.message, "error");
		} finally {
			setIsReplying(false);
		}
	};

	const handleSendStoryReply = async (e, customPrefix = "") => {
		e.preventDefault();
		const raw = customPrefix ? questionAnswer : replyText;
		if (!raw.trim() || !activeStory || isReplying) return;
		setIsReplying(true);
		const msg = raw.trim();
		const convId = authUser.uid < activeStory.userId ? `${authUser.uid}_${activeStory.userId}` : `${activeStory.userId}_${authUser.uid}`;
		try {
			await setDoc(doc(firestore, "conversations", convId), {
				participants: [authUser.uid, activeStory.userId], lastMessage: `${customPrefix || "Replied to story"}: ${msg}`,
				updatedAt: Date.now(), unreadBy: arrayUnion(activeStory.userId),
			}, { merge: true });
			await addDoc(collection(firestore, "conversations", convId, "messages"), {
				senderId: authUser.uid, text: `${customPrefix || "Replied to your story"}: "${msg}"`,
				attachment: activeStory.mediaType === "image" ? { type: "image", url: activeStory.imageURL, name: "Story" } : null,
				createdAt: Date.now(), seen: false,
			});
			await updateDoc(doc(firestore, "users", activeStory.userId), {
				notifications: arrayUnion({
					id: `storyreply_${activeStory.id}_${authUser.uid}_${Date.now()}`, type: "comment",
					fromUid: authUser.uid, fromUsername: authUser.username, fromProfilePic: authUser.profilePicURL || "",
					postImage: activeStory.mediaType === "image" ? activeStory.imageURL : "", commentText: `(Story) ${msg}`, createdAt: Date.now(),
				}),
			});
			setReplyText(""); setQuestionAnswer("");
			showToast("Sent", "Sent to creator!", "success");
		} catch (error) { showToast("Error", error.message, "error"); }
		finally { setIsReplying(false); }
	};

	const handleDeleteStory = async (storyId) => {
		try { await deleteDoc(doc(firestore, "stories", storyId)); showToast("Deleted", "Story removed", "info"); setActiveGroupIdx(null); }
		catch (error) { showToast("Error", error.message, "error"); }
	};

	const handleAddToHighlight = async (story) => {
		if (!story || !authUser) return;
		const hlTitle = window.prompt("Enter Highlight Name (e.g. Travel ✈️, Me ✨):", "Highlights ✨");
		if (!hlTitle || !hlTitle.trim()) return;
		try {
			await addDoc(collection(firestore, "highlights"), {
				userId: authUser.uid,
				title: hlTitle.trim(),
				coverURL: story.imageURL,
				items: [{
					imageURL: story.imageURL,
					mediaType: story.mediaType || "image",
					caption: story.caption || "",
					songURL: story.songURL || "",
					songName: story.songName || "",
					songStartSec: story.songStartSec || 0,
				}],
				createdAt: Date.now(),
			});
			showToast("Added!", `Saved to "${hlTitle.trim()}" highlight!`, "success");
		} catch (e) { showToast("Error", e.message, "error"); }
	};

	const isStoryLiked = activeStory && Array.isArray(activeStory.likes) && activeStory.likes.includes(authUser?.uid);
	const viewerFont = FONT_STYLES[activeStory?.fontIdx || 0] || FONT_STYLES[0];
	const yesVotes = activeStory?.pollYes?.length || 0;
	const noVotes = activeStory?.pollNo?.length || 0;
	const totalVotes = yesVotes + noVotes;
	const yesPct = totalVotes > 0 ? Math.round((yesVotes / totalVotes) * 100) : 50;
	const noPct = totalVotes > 0 ? 100 - yesPct : 50;
	const vPos = activeStory?.pos || DEFAULT_POS;
	const vBgMode = activeStory?.textBgMode || 0;
	const vColor = activeStory?.textColor || "#FFFFFF";
	const vResolvedColor = vBgMode === 1 && vColor === "#FFFFFF" ? "#111111" : vColor;
	const vResolvedBg = vBgMode === 0 ? "transparent" : vBgMode === 1 ? (vColor === "#FFFFFF" ? "#EAB308" : "blackAlpha.800") : "whiteAlpha.300";

	return (
		<>
			<Flex gap={4} overflowX={"auto"} py={4} px={3} mb={4} border={"1px solid"} borderColor={"whiteAlpha.300"} borderRadius={"lg"} bg={"black"}>
				<input type='file' accept='image/*,video/*' hidden ref={fileInputRef} onChange={handleSelectMedia} />

				<VStack spacing={1} cursor={"pointer"} minW={"68px"} onClick={() => !isCompressing && fileInputRef.current.click()}>
					<Box position={"relative"}>
						<Avatar src={authUser?.profilePicURL} size={"md"} opacity={isCompressing ? 0.5 : 1} />
						<Flex position={"absolute"} bottom={0} right={0} bg={"blue.500"} borderRadius={"full"} w={"18px"} h={"18px"} align={"center"} justify={"center"} border={"2px solid black"}>
							<BsPlus size={14} color='white' />
						</Flex>
					</Box>
					<Text fontSize={"11px"} color={"gray.300"} noOfLines={1}>{isCompressing ? "Loading..." : "Add Story"}</Text>
				</VStack>

				<VStack spacing={1} cursor={"pointer"} minW={"68px"} onClick={openLiveCamera}>
					<Flex w={"48px"} h={"48px"} borderRadius={"full"} bgGradient='linear(to-tr, pink.500, orange.400)' align={"center"} justify={"center"} fontSize={"20px"}>
						📸
					</Flex>
					<Text fontSize={"11px"} color={"gray.300"} noOfLines={1}>Live Snap</Text>
				</VStack>

				{groupedStories.map((group, idx) => (
					<VStack
						key={group.userId}
						spacing={1}
						cursor={"pointer"}
						minW={"68px"}
						onClick={() => {
							setIsMuted(false);
							const firstSong = group.stories?.[0]?.songURL;
							if (firstSong) {
								const unlock = new window.Audio(firstSong);
								unlock.volume = 0;
								unlock.play().then(() => unlock.pause()).catch(() => {});
							}
							setActiveGroupIdx(idx);
							setActiveStoryIdx(0);
							setShowViewers(false);
						}}
					>
						<Box p={"2px"} borderRadius={"full"} bgGradient='linear(to-tr, cyan.400, purple.500, pink.500)'>
							<Box p={"2px"} bg={"black"} borderRadius={"full"}><Avatar src={group.profilePicURL} size={"md"} /></Box>
						</Box>
						<Text fontSize={"11px"} color={"white"} noOfLines={1}>{group.userId === authUser?.uid ? "Your Story" : group.username}</Text>
					</VStack>
				))}
			</Flex>

			<StoryCreatorModal isOpen={isAddOpen} onClose={onAddClose} selectedMedia={selectedMedia} setSelectedMedia={setSelectedMedia} authUser={authUser} />

			<Modal isOpen={!!activeStory} onClose={() => setActiveGroupIdx(null)} isCentered size={"md"}>
				<ModalOverlay bg={"blackAlpha.900"} />
				<ModalContent bg={"black"} color={"white"} border={"1px solid"} borderColor={"whiteAlpha.300"} overflow={"hidden"}>
					{activeStory && (
						<Box position={"relative"} h={"640px"} display={"flex"} flexDirection={"column"} justifyContent={"space-between"}>
																					{activeStory.songYoutubeId && !isMuted && (
								<iframe
									key={`${activeStory.id}_${activeStory.songYoutubeId}`}
									src={`${["https://www", "youtube", "com/embed/"].join(".")}${activeStory.songYoutubeId}?autoplay=1&start=${Math.floor(activeStory.songStartSec || 0)}&controls=0`}
									title='Story Music Player'
									allow='autoplay'
									style={{ width: 0, height: 0, border: "none", position: "absolute" }}
								/>
							)}


						{(activeStory.songURL || activeStory.songYoutubeId) && (
	<audio
		ref={viewerAudioRef}
		src={activeStory.songURL}
		loop
		preload="auto"
		onLoadedMetadata={(e) => {
			const start = activeStory.songStartSec || 0;
			e.target.currentTime = start;
			setViewerSongSec(start);
			e.target.muted = isMuted;
			e.target.play().catch(() => {
				e.target.muted = true;
				setIsMuted(true);
				e.target.play().catch(() => {});
			});
		}}
	/>
)}


							<Flex gap={1} p={2} zIndex={2}>
								{activeGroup.stories.map((s, i) => (
									<Progress key={s.id} value={i < activeStoryIdx ? 100 : i === activeStoryIdx ? progress : 0} size='xs' colorScheme='whiteAlpha' bg='whiteAlpha.300' flex={1} borderRadius='full' />
								))}
							</Flex>

							<Flex px={3} py={1} align={"center"} justify={"space-between"} zIndex={2}>
								<Flex align={"center"} gap={2}>
									<Avatar src={activeGroup.profilePicURL} size={"sm"} />
									<Text fontWeight={"bold"} fontSize={"sm"}>{activeGroup.username}</Text>
									<Text fontSize={"xs"} color={"gray.400"}>{timeAgo(activeStory.createdAt)}</Text>
								</Flex>
								<Flex align={"center"} gap={1}>
									{activeStory.userId === authUser?.uid && (
										<IconButton icon={<BsTrash />} size={"sm"} variant='ghost' color='red.400' aria-label='Delete story' onClick={() => handleDeleteStory(activeStory.id)} />
									)}
																		{(activeStory.songURL || activeStory.songYoutubeId) && (

										<IconButton
											icon={isMuted ? <BsVolumeMute size={18} /> : <BsVolumeUp size={18} />}
											size={"sm"}
											variant='ghost'
											color={isMuted ? "red.300" : "green.300"}
											aria-label='Toggle Sound'
											onClick={() => {
												const audio = viewerAudioRef.current;
												if (!audio) return;
												const nextMute = !isMuted;
												audio.muted = nextMute;
												setIsMuted(nextMute);
												if (!nextMute) audio.play().catch(() => {});
											}}
										/>
									)}
									<ModalCloseButton position={"static"} />
								</Flex>
							</Flex>

							<Flex flex={1} align={"center"} justify={"center"} position={"relative"} overflow={"hidden"}>
								<StoryMediaRenderer media={{ url: activeStory.imageURL, type: activeStory.mediaType }} effectObj={STORY_FILTERS[activeStory.filterIdx || 0]} maxH={"430px"} />

								{floatingEmoji && (
									<>
										<style>{`@keyframes emojiBurst { 0% { transform: translate(-50%, 0) scale(0.5); opacity: 1; } 60% { transform: translate(-50%, -90px) scale(1.4); opacity: 1; } 100% { transform: translate(-50%, -150px) scale(1); opacity: 0; } }`}</style>
										<Text position={"absolute"} left={"50%"} bottom={"20px"} fontSize={"54px"} zIndex={12} pointerEvents={"none"} style={{ animation: "emojiBurst 1s ease-out forwards" }}>
											{floatingEmoji}
										</Text>
									</>
								)}

								{activeStory.dualPhotoURL && activeStory.dualLayout === "split" && (
									<Box position={"absolute"} bottom={0} left={0} right={0} h={"50%"} borderTop={"2px solid white"} zIndex={2} overflow={"hidden"}>
										<Image src={activeStory.dualPhotoURL} w={"100%"} h={"100%"} objectFit={"cover"} pointerEvents={"none"} />
									</Box>
								)}
								{activeStory.dualPhotoURL && activeStory.dualLayout !== "split" && (
									<Box position={"absolute"} left={`${activeStory.dualPos?.x ?? 24}%`} top={`${activeStory.dualPos?.y ?? 24}%`} transform={"translate(-50%, -50%)"} w={"110px"} h={"145px"} borderRadius={"xl"} border={"3px solid white"} boxShadow={"0 6px 20px rgba(0,0,0,0.85)"} overflow={"hidden"} zIndex={2} pointerEvents={"none"}>
										<Image src={activeStory.dualPhotoURL} w={"100%"} h={"100%"} objectFit={"cover"} />
									</Box>
								)}

								{activeStory.drawingURL && <Image src={activeStory.drawingURL} position={"absolute"} inset={0} w={"100%"} h={"100%"} pointerEvents={"none"} zIndex={2} />}
								{(() => {
									const lyricsArr = Array.isArray(activeStory.songLyrics) ? activeStory.songLyrics : [];
									const isSyncedObj = lyricsArr.length > 0 && typeof lyricsArr[0] === "object";
									let vLyricIdx = 0;
									if (isSyncedObj) {
										const targetT = (activeStory.lyricBaseOffset || 0) + viewerSongSec;
										for (let i = 0; i < lyricsArr.length; i++) {
											if (lyricsArr[i].time <= targetT) vLyricIdx = i;
											else break;
										}
									} else if (lyricsArr.length > 0) {
										vLyricIdx = Math.floor(viewerSongSec / 2) % lyricsArr.length;
									}
									const getLineText = (item) => (typeof item === "object" ? item?.text : item) || "";

									return activeStory.songName && activeStory.musicStyle !== 0 && activeStory.showMusicBadge !== false && (
										<Box position={"absolute"} left={`${vPos.music?.x ?? 46}%`} top={`${vPos.music?.y ?? 26}%`} transform={"translate(-50%, -50%)"} zIndex={3} color={activeStory.musicColor || "#FFFFFF"}>
											{activeStory.musicStyle === 1 && (
												<Text fontSize={"lg"} fontWeight={"900"} textAlign={"center"} textShadow={"0 2px 10px rgba(0,0,0,0.9)"} px={4}>
													{lyricsArr.length > 0 ? getLineText(lyricsArr[vLyricIdx]) : activeStory.songName}
												</Text>
											)}
											{activeStory.musicStyle === 2 && (
												<Box bg={"blackAlpha.750"} px={3.5} py={2.5} borderRadius={"lg"} textAlign={"left"} maxW={"240px"}>
													{lyricsArr.length > 0 ? (
														lyricsArr.slice(vLyricIdx, vLyricIdx + 3).map((line, i) => (
															<Text key={i} fontSize={i === 0 ? "sm" : "xs"} fontWeight={i === 0 ? "900" : "600"} opacity={i === 0 ? 1 : 0.65} lineHeight={"1.3"}>
																{getLineText(line)}
															</Text>
														))
													) : (
														<>
															<Text fontSize={"md"} fontWeight={"900"} lineHeight={"1.2"}>{activeStory.songName}</Text>
															{activeStory.songArtist && <Text fontSize={"xs"} opacity={0.85} mt={0.5}>♪ {activeStory.songArtist}</Text>}
														</>
													)}
												</Box>
											)}
											{activeStory.musicStyle === 3 && (
												<VStack spacing={0.5} fontFamily={"'Courier New', monospace"} textAlign={"center"} maxW={"240px"}>
													<Text fontSize={"sm"} fontWeight={"800"} bg={"blackAlpha.800"} px={2.5} py={0.5} borderRadius={"sm"}>
														{lyricsArr.length > 0 ? getLineText(lyricsArr[vLyricIdx]) : activeStory.songName}
													</Text>
													<Text fontSize={"xs"} bg={"blackAlpha.800"} px={2} opacity={0.85}>
														{lyricsArr.length > 1 ? getLineText(lyricsArr[vLyricIdx + 1]) : (activeStory.songArtist || "")}
													</Text>
												</VStack>
											)}
											{activeStory.musicStyle === 4 && (
												<Badge bg={"white"} color={"black"} px={3} py={1} borderRadius={"md"} fontSize={"xs"} fontWeight={"800"}>
													{activeStory.songName}
												</Badge>
											)}
											{(activeStory.musicStyle === 5 || !activeStory.musicStyle) && (
												<Flex bg={"blackAlpha.800"} border={"1px solid"} borderColor={"whiteAlpha.300"} p={2} borderRadius={"xl"} align={"center"} gap={2.5} maxW={"200px"}>
													{activeStory.songArt ? <Image src={activeStory.songArt} boxSize={"34px"} borderRadius={"md"} /> : <BsMusicNoteBeamed size={20} color='#38BDF8' />}
													<Box overflow={"hidden"}>
														<Text fontSize={"xs"} fontWeight={"bold"} noOfLines={1}>{activeStory.songName}</Text>
														{activeStory.songArtist && <Text fontSize={"10px"} color={"gray.300"} noOfLines={1}>{activeStory.songArtist}</Text>}
													</Box>
												</Flex>
											)}
										</Box>
									);
								})()}

								

								{activeStory.gifURL && <Image src={activeStory.gifURL} position={"absolute"} left={`${vPos.sticker?.x ?? 75}%`} top={`${vPos.sticker?.y ?? 24}%`} transform={"translate(-50%, -50%)"} w={"80px"} h={"80px"} objectFit={"contain"} pointerEvents={"none"} zIndex={3} />}
								{activeStory.snapProp && (
									<Text position={"absolute"} left={`${activeStory.propPos?.x ?? 50}%`} top={`${activeStory.propPos?.y ?? 35}%`} transform={"translate(-50%, -50%)"} fontSize={`${activeStory.propSize || 64}px`} lineHeight={"1"} pointerEvents={"none"} zIndex={3}>
										{activeStory.snapProp}
									</Text>
								)}

								{activeStory.mentionUsername && <Badge position={"absolute"} left={`${vPos.mention?.x ?? 26}%`} top={`${vPos.mention?.y ?? 22}%`} transform={"translate(-50%, -50%)"} colorScheme='pink' px={2.5} py={1} borderRadius={"full"} fontSize={"xs"} zIndex={3}>@{activeStory.mentionUsername}</Badge>}
								{activeStory.hashtag && <Badge position={"absolute"} left={`${vPos.hashtag?.x ?? 26}%`} top={`${vPos.hashtag?.y ?? 32}%`} transform={"translate(-50%, -50%)"} colorScheme='purple' px={2.5} py={1} borderRadius={"md"} fontSize={"xs"} zIndex={3}>#{activeStory.hashtag}</Badge>}

								{activeStory.countdownMs > 0 && (
									<Box position={"absolute"} left={`${vPos.countdown?.x ?? 46}%`} top={`${vPos.countdown?.y ?? 42}%`} transform={"translate(-50%, -50%)"} bgGradient='linear(to-r, purple.600, pink.500)' color={"white"} px={4} py={2.5} borderRadius={"xl"} boxShadow={"xl"} textAlign={"center"} zIndex={3}>
										<Text fontSize={"11px"} fontWeight={"bold"} textTransform={"uppercase"}>{activeStory.countdownTitle || "COUNTDOWN"}</Text>
										<Text fontSize={"sm"} fontWeight={"900"} fontFamily={"monospace"}>{formatCountdown(activeStory.countdownMs)}</Text>
									</Box>
								)}

								{activeStory.pollQuestion && (
									<Box position={"absolute"} left={`${vPos.poll?.x ?? 46}%`} top={`${vPos.poll?.y ?? 56}%`} transform={"translate(-50%, -50%)"} bg={"white"} color={"black"} px={4} py={3} borderRadius={"xl"} boxShadow={"xl"} w={"230px"} textAlign={"center"} zIndex={3}>
										<Text fontSize={"xs"} fontWeight={"bold"} mb={2}>{activeStory.pollQuestion}</Text>
										<Flex gap={2}>
											<Button size={"xs"} flex={1} colorScheme='green' onClick={() => handleVotePoll("yes")}>YES ({yesPct}%)</Button>
											<Button size={"xs"} flex={1} colorScheme='red' onClick={() => handleVotePoll("no")}>NO ({noPct}%)</Button>
										</Flex>
									</Box>
								)}
																{activeStory.quiz && (
									<Box position={"absolute"} left={`${vPos.quiz?.x ?? 50}%`} top={`${vPos.quiz?.y ?? 60}%`} transform={"translate(-50%, -50%)"} bg={"white"} color={"black"} borderRadius={"xl"} overflow={"hidden"} boxShadow={"xl"} w={"235px"} zIndex={4}>
										<Box bg={"purple.600"} color={"white"} p={2} textAlign={"center"} fontWeight={"bold"} fontSize={"xs"}>{activeStory.quiz.question}</Box>
										<VStack p={2} spacing={1.5} align={"stretch"}>
											{activeStory.quiz.options.map((opt, idx) => {
												const vote = activeStory.quiz.votes?.[authUser?.uid];
												const voted = vote !== undefined || activeStory.userId === authUser?.uid;
												const right = idx === activeStory.quiz.correctIndex;
												return (
													<Button key={idx} size={"xs"} justifyContent={"space-between"} bg={voted ? (right ? "green.200" : vote === idx ? "red.200" : "gray.100") : "gray.100"} color={"black"} onClick={() => handleVoteQuiz(idx)}>
														<Text fontSize={"xs"}>{opt}</Text>
														{voted && (right ? "✅" : vote === idx ? "❌" : "")}
													</Button>
												);
											})}
										</VStack>
									</Box>
								)}


								{activeStory.questionPrompt && (
									<Box position={"absolute"} left={`${vPos.question?.x ?? 46}%`} top={`${vPos.question?.y ?? 68}%`} transform={"translate(-50%, -50%)"} bg={"white"} color={"black"} px={3} py={2.5} borderRadius={"xl"} boxShadow={"xl"} w={"235px"} zIndex={3}>
										<Text fontSize={"xs"} fontWeight={"bold"} textAlign={"center"} mb={1.5}>{activeStory.questionPrompt}</Text>
										{activeStory.userId !== authUser?.uid && (
											<Flex as='form' onSubmit={(e) => handleSendStoryReply(e, `Answered "${activeStory.questionPrompt}"`)} gap={1}>
												<Input size={"xs"} placeholder='Type answer...' value={questionAnswer} onChange={(e) => setQuestionAnswer(e.target.value)} bg={"gray.100"} color={"black"} border={"none"} />
												<IconButton type='submit' icon={<BsSend />} size={"xs"} colorScheme='blue' aria-label='Send answer' />
											</Flex>
										)}
									</Box>
								)}

								{activeStory.caption && (
									<>
										<style>{`
											@keyframes vTxtPop { 0%, 100% { transform: translate(-50%, -50%) scale(1); } 50% { transform: translate(-50%, -50%) scale(1.18); } }
											@keyframes vTxtJump { 0%, 100% { transform: translate(-50%, -50%) translateY(0px); } 50% { transform: translate(-50%, -50%) translateY(-14px); } }
											@keyframes vTxtPulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.45; } }
											@keyframes vTxtType { 0% { clip-path: inset(0 100% 0 0); } 50%, 100% { clip-path: inset(0 0 0 0); } }
										`}</style>
										<Text
											position={"absolute"}
											left={`${vPos.text?.x ?? 46}%`}
											top={`${vPos.text?.y ?? 50}%`}
											transform={"translate(-50%, -50%)"}
											textAlign={activeStory.textAlign || "center"}
											fontSize={`${activeStory.textSize || 18}px`}
											color={vResolvedColor}
											bg={vResolvedBg}
											px={vBgMode > 0 ? 3 : 0}
											py={vBgMode > 0 ? 1 : 0}
											borderRadius={"md"}
											{...viewerFont}
											{...(TEXT_EFFECTS[activeStory.textEffectIdx || 0]?.extra || {})}
											textShadow={TEXT_EFFECTS[activeStory.textEffectIdx || 0]?.shadow || "none"}
											style={{
												animation:
													activeStory.textAnim === "pop" ? "vTxtPop 1.1s ease-in-out infinite"
													: activeStory.textAnim === "jump" ? "vTxtJump 0.9s ease-in-out infinite"
													: activeStory.textAnim === "pulse" ? "vTxtPulse 1.2s ease-in-out infinite"
													: activeStory.textAnim === "typewriter" ? "vTxtType 2.5s steps(20, end) infinite"
													: "none",
											}}
											pointerEvents={"none"}
											zIndex={3}
										>
											{activeStory.caption}
										</Text>
									</>
								)}

								{showViewers && (activeStory.userId === authUser?.uid || activeStory.username === authUser?.username) && (
									<Box position={"absolute"} bottom={"52px"} left={3} right={3} bg={"gray.900"} border={"1px solid"} borderColor={"whiteAlpha.300"} borderRadius={"xl"} p={3} maxH={"180px"} overflowY={"auto"} zIndex={10}>
										<Flex justify={"space-between"} align={"center"} mb={2}>
											<Text fontSize={"xs"} fontWeight={"bold"} color={"blue.300"}>👁️ Viewed by ({activeStory.views?.length || 0})</Text>
											<Button size={"xs"} variant='ghost' onClick={() => setShowViewers(false)}>Close</Button>
										</Flex>
										{viewersList.length === 0 ? (
											<Text fontSize={"xs"} color={"gray.400"}>No views yet.</Text>
										) : (
											<VStack align={"stretch"} spacing={2}>
												{viewersList.map((u) => (
													<Flex key={u.uid} align={"center"} gap={2}>
														<Avatar src={u.profilePicURL} size={"xs"} />
														<Text fontSize={"xs"} fontWeight={"bold"}>{u.username}</Text>
														{Array.isArray(activeStory.likes) && activeStory.likes.includes(u.uid) && (
															<BsHeartFill color='#F56565' size={12} />
														)}
													</Flex>
												))}
											</VStack>
										)}
									</Box>
								)}

								<IconButton icon={<BsChevronLeft />} position={"absolute"} left={2} borderRadius={"full"} size={"sm"} bg={"blackAlpha.600"} onClick={handlePrevStory} aria-label='Previous' />
								<IconButton icon={<BsChevronRight />} position={"absolute"} right={2} borderRadius={"full"} size={"sm"} bg={"blackAlpha.600"} onClick={handleNextStory} aria-label='Next' />
							</Flex>

							<Box p={3} bg={"blackAlpha.900"}>
								{activeStory.mentionUid === authUser?.uid && (
									<Button size={"xs"} w={"full"} mb={2} colorScheme='pink' leftIcon={<BsRepeat />} onClick={() => handleReshareStory(activeStory)}>
										Add to Your Story
									</Button>
								)}

								{(activeStory.userId === authUser?.uid || activeStory.username === authUser?.username) ? (
									<Flex align={"center"} justify={"center"} gap={4} fontSize={"xs"} color={"gray.400"}>
										<Flex align={"center"} gap={1} cursor={"pointer"} onClick={handleOpenViewers} textDecoration={"underline"}>
											<BsEye />
											<Text>{activeStory.views?.length || 0} views</Text>
										</Flex>
										<Flex align={"center"} gap={1}>
											<BsHeartFill color='#F56565' />
											<Text>{activeStory.likes?.length || 0} likes</Text>
										</Flex>
										<Button size={"xs"} colorScheme='purple' variant='outline' onClick={() => handleAddToHighlight(activeStory)}>
											⭐ Highlight
										</Button>
									</Flex>
								) : (
									<VStack spacing={2} w={"full"}>
										<Flex justify={"space-around"} w={"full"} px={2}>
											{QUICK_REACTIONS.map((emoji) => (
												<Text
													key={emoji}
													fontSize={"22px"}
													cursor={"pointer"}
													transition={"transform 0.15s"}
													_hover={{ transform: "scale(1.3)" }}
													onClick={() => handleQuickReaction(emoji)}
												>
													{emoji}
												</Text>
											))}
										</Flex>
										<Flex as='form' onSubmit={(e) => handleSendStoryReply(e)} gap={2} align={"center"} w={"full"}>
											<Input placeholder={`Reply to ${activeGroup.username}...`} value={replyText} onChange={(e) => setReplyText(e.target.value)} size={"sm"} borderRadius={"full"} bg={"whiteAlpha.200"} border={"none"} />
											<IconButton icon={isStoryLiked ? <BsHeartFill color='#F56565' size={18} /> : <BsHeart size={18} />} onClick={handleLikeStory} variant='ghost' aria-label='Like story' />
											<IconButton type='submit' icon={<BsSend />} size={"sm"} colorScheme='blue' borderRadius={"full"} isLoading={isReplying} aria-label='Send reply' />
										</Flex>
									</VStack>
								)}
							</Box>
						</Box>
					)}
				</ModalContent>
			</Modal>

			<Modal isOpen={isCameraOpen} onClose={closeLiveCamera} isCentered size={"md"}>
				<ModalOverlay bg={"blackAlpha.900"} />
				<ModalContent bg={"black"} color={"white"} border={"1px solid"} borderColor={"whiteAlpha.300"} borderRadius={"2xl"} overflow={"hidden"}>
					<Box position={"relative"} h={"540px"} bg={"black"}>
						<video
							ref={liveVideoRef}
							autoPlay
							playsInline
							muted
							style={{
								width: "100%",
								height: "100%",
								objectFit: "cover",
								transform: "scaleX(-1)",
								filter: STORY_FILTERS[camFilterIdx]?.css || "none",
							}}
						/>
						<IconButton icon={<BsChevronLeft />} position={"absolute"} top={3} left={3} borderRadius={"full"} bg={"blackAlpha.700"} onClick={closeLiveCamera} aria-label='Close Camera' />

						<Box position={"absolute"} bottom={4} left={0} right={0}>
							<Flex gap={2} overflowX={"auto"} px={3} mb={4}>
								{STORY_FILTERS.slice(0, 10).map((f, idx) => (
									<Button key={f.name} size={"xs"} borderRadius={"full"} minW={"fit-content"} colorScheme={camFilterIdx === idx ? "pink" : "blackAlpha"} onClick={() => setCamFilterIdx(idx)}>
										{f.name}
									</Button>
								))}
							</Flex>
							<Flex justify={"center"}>
								<Box
									w={"64px"}
									h={"64px"}
									borderRadius={"full"}
									border={"4px solid white"}
									bg={"whiteAlpha.400"}
									cursor={"pointer"}
									_active={{ transform: "scale(0.9)" }}
									onClick={captureLiveSnap}
								/>
							</Flex>
						</Box>
					</Box>
				</ModalContent>
			</Modal>
		</>
	);
};

export default StoriesBar;
