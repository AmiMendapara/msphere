import { Avatar, AvatarBadge, Box, Button, CloseButton, Flex, IconButton, Image, Input, Modal, ModalBody, ModalCloseButton, ModalContent, ModalHeader, ModalOverlay, Spinner, Text, VStack } from "@chakra-ui/react";
import { useEffect, useRef, useState } from "react";
import { addDoc, arrayRemove, arrayUnion, collection, deleteDoc, doc, getDoc, getDocs, onSnapshot, orderBy, query, setDoc, updateDoc, where } from "firebase/firestore";
import { firestore, registerPushNotifications, sendPushAlert } from "../../firebase/firebase";
import useAuthStore from "../../store/authStore";
import useShowToast from "../../hooks/useShowToast";
import { BsCameraVideo, BsChevronLeft, BsChevronRight, BsHeart, BsHeartFill, BsImage, BsMicFill, BsPaperclip, BsPencil, BsPlayFill, BsPlusLg, BsReply, BsSearch, BsSend, BsStopCircleFill, BsTelephone, BsTrash, BsTv } from "react-icons/bs";
import { AiOutlineFile } from "react-icons/ai";
import { useNavigate } from "react-router-dom";
import CallModal from "../../components/Chat/CallModal";
import { timeAgo } from "../../utils/timeAgo";

const YT_API_KEY = "AIzaSyA7Wnim5W1SK7D6lnrrcLsohHxsYPT9IhA";
const YT_API_BASE = "https://" + ["www", "googleapis", "com"].join(".") + "/youtube/v3/search";
const YT_EMBED_BASE = "https://" + ["www", "youtube", "com"].join(".") + "/embed";

const fetchWatchPartyReels = async (keyword = "viral shorts india") => {
	if (!YT_API_KEY) return [];
	try {
		const url = `${YT_API_BASE}?part=snippet&type=video&videoDuration=short&videoEmbeddable=true&maxResults=12&q=${encodeURIComponent(keyword)}&key=${YT_API_KEY}`;
		const res = await fetch(url);
		const data = await res.json();
		if (!data.items) return [];
		return data.items.map((item) => ({
			id: `yt_${item.id.videoId}`,
			isYouTube: true,
			videoId: item.id.videoId,
			username: item.snippet.channelTitle.toLowerCase().replace(/\s+/g, "_").slice(0, 20),
			caption: item.snippet.title,
		}));
	} catch (e) {
		return [];
	}
};

const compressImage = (dataUrl, maxWidth = 700) => {
	return new Promise((resolve) => {
		const img = new window.Image();
		img.src = dataUrl;
		img.onload = () => {
			const canvas = document.createElement("canvas");
			const scale = Math.min(1, maxWidth / img.width);
			canvas.width = img.width * scale;
			canvas.height = img.height * scale;
			canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
			resolve(canvas.toDataURL("image/jpeg", 0.7));
		};
	});
};

const isUserOnline = (lastActive) => {
	if (!lastActive) return false;
	return Date.now() - lastActive < 60 * 1000;
};

const QUICK_REACTIONS = ["❤️", "😂", "😮", "😢", "🔥", "👏"];

const ALL_REACTIONS = [
	"❤️", "😂", "😮", "😢", "🔥", "👏", "😍", "🥰", "😘", "😎",
	"🤩", "🥳", "😭", "😡", "🤯", "🥺", "🙏", "💯", "👍", "👎",
	"🙌", "🤝", "💪", "🎉", "✨", "💖", "💔", "💀", "🤡", "👀",
	"🙈", "🙉", "🙊", "💐", "🌹", "🎶", "💃", "🕺", "⚡", "👑"
];

const ChatPage = () => {
	const authUser = useAuthStore((state) => state.user);
	const showToast = useShowToast();
	const navigate = useNavigate();
	const [chatUsers, setChatUsers] = useState([]);
	const [conversationsMap, setConversationsMap] = useState({});
	const [selectedUserId, setSelectedUserId] = useState(null);
	const [messages, setMessages] = useState([]);
	const [text, setText] = useState("");
	const [attachment, setAttachment] = useState(null);
	const [isSending, setIsSending] = useState(false);
	const [isLoadingUsers, setIsLoadingUsers] = useState(true);
	const [activeCall, setActiveCall] = useState(null);
	const [incomingCall, setIncomingCall] = useState(null);
	const [, setTick] = useState(0);
		const [replyingTo, setReplyingTo] = useState(null);
	const [editingMsg, setEditingMsg] = useState(null);
	const [heartBurstMsgId, setHeartBurstMsgId] = useState(null);
	const [isRecording, setIsRecording] = useState(false);
	const [recordingSec, setRecordingSec] = useState(0);

	const inputRef = useRef(null);
	const lastTapRef = useRef({ id: null, time: 0 });
	const mediaRecorderRef = useRef(null);
	const audioChunksRef = useRef(new Array());
	const recordTimerRef = useRef(null);


	// Shared Reel Player Modal State
	const [openedSharedReel, setOpenedSharedReel] = useState(null);
	const [openedReelData, setOpenedReelData] = useState(null);
	const [isLoadingSharedReel, setIsLoadingSharedReel] = useState(false);
	const [reelCommentText, setReelCommentText] = useState("");
	const [ytLiked, setYtLiked] = useState(false);
	const [ytComments, setYtComments] = useState([]);

	// Reaction Picker State
	const [reactPickerMsgId, setReactPickerMsgId] = useState(null);
	const [showFullEmojiDrawer, setShowFullEmojiDrawer] = useState(false);
	const [customEmojiInput, setCustomEmojiInput] = useState("");

	// Watch Party (Co-Watch Reels Together) State
	const [isWatchPartyOpen, setIsWatchPartyOpen] = useState(false);
	const [isLoadingParty, setIsLoadingParty] = useState(false);
	const [partyTopicQuery, setPartyTopicQuery] = useState("");
	const [partyChatText, setPartyChatText] = useState("");
	const [floatingReaction, setFloatingReaction] = useState(null);

	const mediaInputRef = useRef(null);
	const fileInputRef = useRef(null);
	const messagesEndRef = useRef(null);
	const typingTimeoutRef = useRef(null);
	const customEmojiRef = useRef(null);
	const lastReactionIdRef = useRef(null);

	const getConversationId = (uid1, uid2) => (uid1 < uid2 ? `${uid1}_${uid2}` : `${uid2}_${uid1}`);
	const selectedUser = chatUsers.find((u) => u.uid === selectedUserId) || null;

	useEffect(() => {
		const timer = setInterval(() => setTick((t) => t + 1), 15000);
		return () => clearInterval(timer);
	}, []);

	useEffect(() => {
		if (!authUser?.uid) return;
		const updateHeartbeat = () => {
			updateDoc(doc(firestore, "users", authUser.uid), { lastActive: Date.now() }).catch(() => {});
		};
		updateHeartbeat();
		const hbTimer = setInterval(updateHeartbeat, 30000);
		return () => clearInterval(hbTimer);
	}, [authUser?.uid]);
	useEffect(() => {
		if (authUser?.uid) registerPushNotifications(authUser.uid);
	}, [authUser?.uid]);

	useEffect(() => {
		if (!authUser?.uid) return;
		const q = query(collection(firestore, "calls"), where("receiverId", "==", authUser.uid), where("status", "==", "ringing"));
		const unsubscribe = onSnapshot(q, (snapshot) => {
			if (!snapshot.empty) {
				const d = snapshot.docs[0];
				setIncomingCall({ id: d.id, ...d.data() });
			} else {
				setIncomingCall(null);
			}
		});
		return () => unsubscribe();
	}, [authUser?.uid]);

	useEffect(() => {
		if (!authUser?.uid) return;
		const q = query(collection(firestore, "conversations"), where("participants", "array-contains", authUser.uid));
		const unsubscribe = onSnapshot(q, (snapshot) => {
			const map = {};
			snapshot.forEach((d) => { map[d.id] = d.data(); });
			setConversationsMap(map);
		});
		return () => unsubscribe();
	}, [authUser?.uid]);

	useEffect(() => {
		if (!authUser) return;
		const following = Array.isArray(authUser.following) ? authUser.following : [];
		const followers = Array.isArray(authUser.followers) ? authUser.followers : [];
		const uniqueIds = [...new Set([...following, ...followers])].filter((id) => id !== authUser.uid);
		if (uniqueIds.length === 0) {
			setChatUsers([]);
			setIsLoadingUsers(false);
			return;
		}
		const q = query(collection(firestore, "users"), where("uid", "in", uniqueIds.slice(0, 30)));
		const unsubscribe = onSnapshot(q, (snap) => {
			const fetched = [];
			snap.forEach((d) => fetched.push({ id: d.id, ...d.data() }));
			setChatUsers(fetched);
			setIsLoadingUsers(false);
		});
		return () => unsubscribe();
	}, [authUser]);

	useEffect(() => {
		if (!authUser || !selectedUserId) return;
		const convId = getConversationId(authUser.uid, selectedUserId);
		const convRef = doc(firestore, "conversations", convId);
		getDoc(convRef).then((snap) => {
			if (snap.exists()) updateDoc(convRef, { unreadBy: arrayRemove(authUser.uid) }).catch(() => {});
		});
		const q = query(collection(firestore, "conversations", convId, "messages"), orderBy("createdAt", "asc"));
		const unsubscribe = onSnapshot(q, (snapshot) => {
			const loadedMsgs = [];
			snapshot.forEach((d) => {
				const data = d.data();
				loadedMsgs.push({ id: d.id, ...data });
				if (data.senderId !== authUser.uid && !data.seen) {
					updateDoc(doc(firestore, "conversations", convId, "messages", d.id), { seen: true }).catch(() => {});
				}
			});
			setMessages(loadedMsgs);
			updateDoc(convRef, { unreadBy: arrayRemove(authUser.uid) }).catch(() => {});
			setTimeout(() => messagesEndRef.current?.scrollIntoView({ behavior: "smooth" }), 100);
		});
		return () => {
			unsubscribe();
			setDoc(convRef, { typing: { [authUser.uid]: false } }, { merge: true }).catch(() => {});
		};
	}, [authUser, selectedUserId]);

	const activeConv = selectedUser && authUser ? conversationsMap[getConversationId(authUser.uid, selectedUser.uid)] : null;
	const watchPartyState = activeConv?.watchParty || null;

	// Sync Floating Emoji Reaction in Watch Party
	useEffect(() => {
		const latestReact = watchPartyState?.lastReaction;
		if (latestReact?.id && latestReact.id !== lastReactionIdRef.current) {
			lastReactionIdRef.current = latestReact.id;
			setFloatingReaction(latestReact);
			const t = setTimeout(() => setFloatingReaction(null), 1600);
			return () => clearTimeout(t);
		}
	}, [watchPartyState?.lastReaction?.id]);

	const buildSyncedPartyList = async (searchTopic = "viral shorts india") => {
		const items = [];
		try {
			const q = query(collection(firestore, "reels"), orderBy("createdAt", "desc"));
			const snap = await getDocs(q);
			snap.forEach((d) => {
				const r = d.data();
				items.push({
					id: d.id,
					isUserReel: true,
					videoURL: r.videoURL,
					username: r.username,
					caption: r.caption || "",
				});
			});
		} catch (e) {}

		const ytItems = await fetchWatchPartyReels(searchTopic);
		return [...items, ...ytItems];
	};

	const handleStartOrJoinWatchParty = async () => {
		if (!authUser || !selectedUser) return;
		const convId = getConversationId(authUser.uid, selectedUser.uid);
		const convRef = doc(firestore, "conversations", convId);
		setIsWatchPartyOpen(true);

		if (!watchPartyState?.active || !Array.isArray(watchPartyState?.reels) || watchPartyState.reels.length === 0) {
			setIsLoadingParty(true);
			const syncedReels = await buildSyncedPartyList("viral shorts india");
			setIsLoadingParty(false);

			await setDoc(convRef, {
				participants: [authUser.uid, selectedUser.uid],
				lastMessage: "🍿 Started a Watch Party!",
				updatedAt: Date.now(),
				unreadBy: arrayUnion(selectedUser.uid),
				watchParty: {
					active: true,
					hostUid: authUser.uid,
					hostName: authUser.username,
					reelIndex: 0,
					reels: syncedReels,
					chatMessages: [],
					lastReaction: null,
				},
			}, { merge: true }).catch(() => {});
		}
	};

	const handleSearchPartyTopic = async (e) => {
		e.preventDefault();
		if (!partyTopicQuery.trim() || !authUser || !selectedUser) return;
		setIsLoadingParty(true);
		const ytItems = await fetchWatchPartyReels(`${partyTopicQuery.trim()} shorts`);
		setIsLoadingParty(false);
		if (ytItems.length === 0) {
			showToast("No reels found", "Try another keyword", "info");
			return;
		}
		const convId = getConversationId(authUser.uid, selectedUser.uid);
		await updateDoc(doc(firestore, "conversations", convId), {
			"watchParty.reels": ytItems,
			"watchParty.reelIndex": 0,
		}).catch(() => {});
		setPartyTopicQuery("");
	};

	const handleChangePartyReel = async (newIdx) => {
		const list = watchPartyState?.reels || [];
		if (!authUser || !selectedUser || list.length === 0) return;
		const wrappedIdx = ((newIdx % list.length) + list.length) % list.length;
		const convId = getConversationId(authUser.uid, selectedUser.uid);
		await updateDoc(doc(firestore, "conversations", convId), {
			"watchParty.reelIndex": wrappedIdx,
			"watchParty.updatedBy": authUser.username,
		}).catch(() => {});
	};

	const handleSendPartyReaction = async (emoji) => {
		if (!authUser || !selectedUser) return;
		const convId = getConversationId(authUser.uid, selectedUser.uid);
		await updateDoc(doc(firestore, "conversations", convId), {
			"watchParty.lastReaction": {
				id: `${authUser.uid}_${Date.now()}`,
				emoji,
				sender: authUser.username,
			},
		}).catch(() => {});
	};

	const handleSendPartyChat = async (e) => {
		e.preventDefault();
		if (!partyChatText.trim() || !authUser || !selectedUser) return;
		const convId = getConversationId(authUser.uid, selectedUser.uid);
		const msgObj = {
			id: `${authUser.uid}_${Date.now()}`,
			sender: authUser.username,
			text: partyChatText.trim(),
		};
		setPartyChatText("");
		await updateDoc(doc(firestore, "conversations", convId), {
			"watchParty.chatMessages": arrayUnion(msgObj),
		}).catch(() => {});
	};

	const handleEndWatchParty = async () => {
		setIsWatchPartyOpen(false);
		if (!authUser || !selectedUser) return;
		const convId = getConversationId(authUser.uid, selectedUser.uid);
		await updateDoc(doc(firestore, "conversations", convId), {
			"watchParty.active": false,
		}).catch(() => {});
	};

	// Listen to real-time updates when a User Reel is opened from Chat
	useEffect(() => {
		if (!openedSharedReel || openedSharedReel.isYouTube || !openedSharedReel.id) {
			setOpenedReelData(null);
			return;
		}
		setIsLoadingSharedReel(true);
		const unsubscribe = onSnapshot(doc(firestore, "reels", openedSharedReel.id), (snap) => {
			if (snap.exists()) {
				setOpenedReelData({ id: snap.id, ...snap.data() });
			} else {
				setOpenedReelData(null);
			}
			setIsLoadingSharedReel(false);
		});
		return () => unsubscribe();
	}, [openedSharedReel]);

	const handleOpenSharedMedia = (sharedMedia) => {
		if (!sharedMedia) return;
		if (sharedMedia.type === "reel") {
			setYtLiked(false);
			setYtComments([]);
			setReelCommentText("");
			setOpenedSharedReel(sharedMedia);
		} else {
			navigate(`/${sharedMedia.ownerUsername}`);
		}
	};

	const handleReactToMessage = async (msg, emoji) => {
		if (!authUser || !selectedUser || !emoji) return;
		const cleanEmoji = emoji.trim();
		if (!cleanEmoji) return;

		const convId = getConversationId(authUser.uid, selectedUser.uid);
		const msgRef = doc(firestore, "conversations", convId, "messages", msg.id);
		const currentReactions = msg.reactions || {};
		const nextVal = currentReactions[authUser.uid] === cleanEmoji ? null : cleanEmoji;

		try {
			await updateDoc(msgRef, {
				[`reactions.${authUser.uid}`]: nextVal,
			});
			if (nextVal && msg.senderId !== authUser.uid) {
				await updateDoc(doc(firestore, "conversations", convId), {
					lastMessage: `Reacted ${cleanEmoji} to a message`,
					updatedAt: Date.now(),
					unreadBy: arrayUnion(selectedUser.uid),
				});
			}
		} catch (e) {}
		setReactPickerMsgId(null);
		setShowFullEmojiDrawer(false);
		setCustomEmojiInput("");
	};
		const handleMessageDoubleTap = (msg) => {
		const now = Date.now();
		if (lastTapRef.current.id === msg.id && now - lastTapRef.current.time < 320) {
			setHeartBurstMsgId(msg.id);
			handleReactToMessage(msg, "❤️");
			setTimeout(() => setHeartBurstMsgId(null), 700);
			lastTapRef.current = { id: null, time: 0 };
		} else {
			lastTapRef.current = { id: msg.id, time: now };
		}
	};

	const handleDeleteMessage = async (msg) => {
		if (!authUser || !selectedUser) return;
		if (!window.confirm("Unsend this message for everyone?")) return;
		const convId = getConversationId(authUser.uid, selectedUser.uid);
		try {
			await deleteDoc(doc(firestore, "conversations", convId, "messages", msg.id));
			await updateDoc(doc(firestore, "conversations", convId), {
				lastMessage: "🚫 Message unsent",
				updatedAt: Date.now(),
			}).catch(() => {});
			showToast("Unsent", "Message removed", "info");
		} catch (e) {
			showToast("Error", e.message, "error");
		}
	};

	const handleStartEditMessage = (msg) => {
		setEditingMsg(msg);
		setReplyingTo(null);
		setText(msg.text || "");
		setTimeout(() => inputRef.current?.focus(), 80);
	};

	const handleStartReplyMessage = (msg) => {
		const preview = msg.text
			? msg.text
			: msg.sharedMedia
			? `${msg.sharedMedia.type === "reel" ? "🎬 Reel" : "🖼️ Post"} by @${msg.sharedMedia.ownerUsername}`
			: msg.attachment?.type === "audio"
			? "🎤 Voice message"
			: msg.attachment
			? `📎 ${msg.attachment.type}`
			: "Message";

		setReplyingTo({
			id: msg.id,
			senderName: msg.senderId === authUser.uid ? authUser.username : selectedUser.username,
			preview,
		});
		setEditingMsg(null);
		setTimeout(() => inputRef.current?.focus(), 80);
	};

	const startVoiceRecording = async () => {
		if (isRecording || !selectedUser) return;
		try {
			const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
			const recorder = new MediaRecorder(stream);
			mediaRecorderRef.current = recorder;
			audioChunksRef.current = new Array();

			recorder.ondataavailable = (e) => {
				if (e.data.size > 0) audioChunksRef.current.push(e.data);
			};

			recorder.onstop = async () => {
				stream.getTracks().forEach((t) => t.stop());
				const audioBlob = new Blob(audioChunksRef.current, { type: "audio/webm" });
				if (audioBlob.size < 500) return;

				const reader = new FileReader();
				reader.onload = async () => {
					const convId = getConversationId(authUser.uid, selectedUser.uid);
					setIsSending(true);
					try {
						await setDoc(doc(firestore, "conversations", convId), {
							participants: new Array(authUser.uid, selectedUser.uid),
							lastMessage: "🎤 Voice message",
							updatedAt: Date.now(),
							unreadBy: arrayUnion(selectedUser.uid),
						}, { merge: true });

												await addDoc(collection(firestore, "conversations", convId, "messages"), {
							senderId: authUser.uid,
							text: "",
							attachment: { type: "audio", url: reader.result, name: `Voice (${recordingSec}s)` },
							replyTo: replyingTo || null,
							createdAt: Date.now(),
							seen: false,
						});


						sendPushAlert({
							recipientUid: selectedUser.uid,
							title: `🎤 Voice message from @${authUser.username}`,
							body: "Sent a voice note",
							url: "/messages",
							category: "messages",
						});
						setReplyingTo(null);
					} catch (err) {
						showToast("Error", err.message, "error");
					} finally {
						setIsSending(false);
					}
				};
				reader.readAsDataURL(audioBlob);
			};

			recorder.start();
			setIsRecording(true);
			setRecordingSec(0);
			recordTimerRef.current = setInterval(() => {
				setRecordingSec((s) => {
					if (s >= 45) {
						stopVoiceRecording();
						return 45;
					}
					return s + 1;
				});
			}, 1000);
		} catch (err) {
			showToast("Mic Error", "Please allow microphone permission.", "error");
		}
	};

	const stopVoiceRecording = () => {
		if (recordTimerRef.current) {
			clearInterval(recordTimerRef.current);
			recordTimerRef.current = null;
		}
		if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
			mediaRecorderRef.current.stop();
		}
		setIsRecording(false);
	};


	const handleLikeOpenedReel = async () => {
		if (!openedSharedReel || !authUser) return;
		if (openedSharedReel.isYouTube) {
			setYtLiked((prev) => !prev);
			return;
		}
		if (!openedReelData) return;
		const isLiked = Array.isArray(openedReelData.likes) && openedReelData.likes.includes(authUser.uid);
		await updateDoc(doc(firestore, "reels", openedReelData.id), {
			likes: isLiked ? arrayRemove(authUser.uid) : arrayUnion(authUser.uid),
		});
	};

	const handleCommentOpenedReel = async (e) => {
		e.preventDefault();
		if (!reelCommentText.trim() || !authUser || !openedSharedReel) return;
		if (openedSharedReel.isYouTube) {
			setYtComments((prev) => [...prev, { username: authUser.username, text: reelCommentText.trim() }]);
			setReelCommentText("");
			return;
		}
		if (!openedReelData) return;
		await updateDoc(doc(firestore, "reels", openedReelData.id), {
			comments: arrayUnion({
				id: `${authUser.uid}_${Date.now()}`,
				userId: authUser.uid,
				username: authUser.username,
				profilePicURL: authUser.profilePicURL || "",
				text: reelCommentText.trim(),
				createdAt: Date.now(),
			}),
		});
		setReelCommentText("");
	};

	const handleTextChange = (e) => {
		const val = e.target.value;
		setText(val);
		if (!authUser || !selectedUser) return;
		const convId = getConversationId(authUser.uid, selectedUser.uid);
		const convRef = doc(firestore, "conversations", convId);

		setDoc(convRef, {
			participants: [authUser.uid, selectedUser.uid],
			typing: { [authUser.uid]: val.trim().length > 0 },
		}, { merge: true }).catch(() => {});

		if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
		typingTimeoutRef.current = setTimeout(() => {
			setDoc(convRef, { typing: { [authUser.uid]: false } }, { merge: true }).catch(() => {});
		}, 2000);
	};

	const handleFileSelect = (e, category) => {
		const file = e.target.files?.[0];
		if (!file) return;
		if (category !== "image" && file.size > 5 * 1024 * 1024) {
			showToast("File too large", "Please select a video/file smaller than 5 MB.", "error");
			e.target.value = "";
			return;
		}
		const reader = new FileReader();
		reader.onload = async () => {
			let finalUrl = reader.result;
			let fileType = file.type.startsWith("image/") ? "image" : file.type.startsWith("video/") ? "video" : "file";
			if (fileType === "image") finalUrl = await compressImage(reader.result, 700);
			setAttachment({ type: fileType, url: finalUrl, name: file.name });
		};
		reader.readAsDataURL(file);
		e.target.value = "";
	};

	const handleSendMessage = async (e) => {
		e.preventDefault();
		if ((!text.trim() && !attachment) || !selectedUser || isSending) return;
		setIsSending(true);
		const convId = getConversationId(authUser.uid, selectedUser.uid);
		if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
		try {
						if (editingMsg) {
				if (!text.trim()) {
					setIsSending(false);
					return;
				}
				await updateDoc(doc(firestore, "conversations", convId, "messages", editingMsg.id), {
					text: text.trim(),
					edited: true,
				});
				await updateDoc(doc(firestore, "conversations", convId), {
					lastMessage: `✏️ ${text.trim()}`,
					updatedAt: Date.now(),
				}).catch(() => {});
				setEditingMsg(null);
				setText("");
				setIsSending(false);
				return;
			}

			let finalAttachment = attachment || null;
			if (attachment && attachment.url.length > 650 * 1024) {
				const CHUNK_SIZE = 650 * 1024;
				const totalChunks = Math.ceil(attachment.url.length / CHUNK_SIZE);
				const chunkIds = [];
				for (let i = 0; i < totalChunks; i++) {
					const part = attachment.url.slice(i * CHUNK_SIZE, (i + 1) * CHUNK_SIZE);
					const cRef = await addDoc(collection(firestore, "conversations", convId, "chunks"), { part, index: i });
					chunkIds.push(cRef.id);
				}
				finalAttachment = { type: attachment.type, url: "", chunkIds, name: attachment.name };
			}

			await setDoc(doc(firestore, "conversations", convId), {
				participants: [authUser.uid, selectedUser.uid],
				lastMessage: text.trim() || `Sent a ${attachment.type}`,
				updatedAt: Date.now(),
				unreadBy: arrayUnion(selectedUser.uid),
				typing: { [authUser.uid]: false },
			}, { merge: true });
						await addDoc(collection(firestore, "conversations", convId, "messages"), {
				senderId: authUser.uid,
				text: text.trim(),
				attachment: finalAttachment,
				replyTo: replyingTo || null,
				createdAt: Date.now(),
				seen: false,
			});
			sendPushAlert({
				recipientUid: selectedUser.uid,
				title: `New message from @${authUser.username}`,
				body: text.trim() || `Sent a ${attachment?.type || "media"}`,
				url: "/messages",
				category: "messages",
			});

			setText("");
			setAttachment(null);
			setReplyingTo(null);

		} catch (error) { showToast("Error", error.message, "error"); } finally { setIsSending(false); }
	};

	const handleDownloadChunked = async (att) => {
		if (att.url) {
			const a = document.createElement("a");
			a.href = att.url;
			a.download = att.name || "file";
			a.click();
			return;
		}
		if (!att.chunkIds?.length || !selectedUser) return;
		showToast("Downloading...", "Preparing your file...", "info");
		const convId = getConversationId(authUser.uid, selectedUser.uid);
		let fullUrl = "";
		for (const cid of att.chunkIds) {
			const snap = await getDoc(doc(firestore, "conversations", convId, "chunks", cid));
			if (snap.exists()) fullUrl += snap.data().part;
		}
		const a = document.createElement("a");
		a.href = fullUrl;
		a.download = att.name || "file";
		a.click();
	};

	const startCall = (type) => {
		if (!selectedUser) return;
		const newCallId = `${authUser.uid}_${selectedUser.uid}_${Date.now()}`;
		setActiveCall({ callId: newCallId, callType: type, isCaller: true, otherUser: selectedUser });
		   sendPushAlert({
   	recipientUid: selectedUser.uid,
   	title: `Incoming ${type === "video" ? "Video" : "Audio"} Call 📞`,
   	body: `@${authUser.username} is calling you on MSphere...`,
   	url: "/chat",
   });

	};

	const acceptIncomingCall = () => {
		if (!incomingCall) return;
		setActiveCall({
			callId: incomingCall.id,
			callType: incomingCall.callType,
			isCaller: false,
			otherUser: { uid: incomingCall.callerId, username: incomingCall.callerName, profilePicURL: incomingCall.callerPic },
		});
		setIncomingCall(null);
	};

	const declineIncomingCall = async () => {
		if (!incomingCall) return;
		try {
			await updateDoc(doc(firestore, "calls", incomingCall.id), { status: "ended" });
			await deleteDoc(doc(firestore, "calls", incomingCall.id));
		} catch (e) {}
		setIncomingCall(null);
	};

	const selectedOnline = selectedUser ? isUserOnline(selectedUser.lastActive) : false;
	const isOtherTyping = Boolean(selectedUser && activeConv?.typing?.[selectedUser.uid]);

	const isOpenedReelLiked = openedSharedReel?.isYouTube
		? ytLiked
		: Boolean(Array.isArray(openedReelData?.likes) && openedReelData.likes.includes(authUser?.uid));
	const openedReelLikesCount = openedSharedReel?.isYouTube
		? (ytLiked ? 1 : 0)
		: (openedReelData?.likes?.length || 0);
	const openedReelComments = openedSharedReel?.isYouTube
		? ytComments
		: (openedReelData?.comments || []);

	const partyReelsList = Array.isArray(watchPartyState?.reels) ? watchPartyState.reels : [];
	const syncedPartyIdx = partyReelsList.length > 0 ? (watchPartyState?.reelIndex || 0) % partyReelsList.length : 0;
	const currentPartyReel = partyReelsList[syncedPartyIdx] || null;
	const partyChatMessages = Array.isArray(watchPartyState?.chatMessages) ? watchPartyState.chatMessages.slice(-6) : [];

	return (
		<Flex h={"100vh"} w={"full"} maxW={"1000px"} mx={"auto"} borderX={"1px solid"} borderColor={"whiteAlpha.300"} position={"relative"}>
			<style>{`
				@keyframes typingBounce {
					0%, 80%, 100% { transform: translateY(0); opacity: 0.4; }
					40% { transform: translateY(-4px); opacity: 1; }
				}
				@keyframes partyFloat {
					0% { transform: translateY(0) scale(0.8); opacity: 1; }
					100% { transform: translateY(-130px) scale(1.4); opacity: 0; }
				}
			`}</style>
			{incomingCall && !activeCall && (
				<Flex position={"fixed"} top={5} right={5} zIndex={9999} bg={"gray.800"} border={"1px solid"} borderColor={"blue.400"} p={4} borderRadius={"xl"} align={"center"} gap={4} boxShadow={"xl"}>
					<Avatar src={incomingCall.callerPic} size={"md"} />
					<VStack align={"start"} spacing={0}>
						<Text fontWeight={"bold"} fontSize={"sm"}>{incomingCall.callerName}</Text>
						<Text fontSize={"xs"} color={"blue.300"}>Incoming {incomingCall.callType} call...</Text>
					</VStack>
					<Button size={"sm"} colorScheme='green' onClick={acceptIncomingCall}>Accept</Button>
					<Button size={"sm"} colorScheme='red' onClick={declineIncomingCall}>Decline</Button>
				</Flex>
			)}

			<Box w={{ base: selectedUser ? "0" : "full", md: "320px" }} display={{ base: selectedUser ? "none" : "block", md: "block" }} borderRight={"1px solid"} borderColor={"whiteAlpha.300"} overflowY={"auto"}>
				<Box p={5} borderBottom={"1px solid"} borderColor={"whiteAlpha.300"}>
					<Text fontSize={"lg"} fontWeight={"bold"}>{authUser?.username}</Text>
					<Text fontSize={"xs"} color={"gray.400"}>Messages</Text>
				</Box>
				{isLoadingUsers ? <Flex justify={"center"} py={10}><Spinner /></Flex> : chatUsers.length === 0 ? <Text p={5} fontSize={"sm"} color={"gray.500"}>Follow users to start chatting!</Text> : (
					<VStack spacing={0} align={"stretch"}>
						{chatUsers.map((u) => {
							const conv = conversationsMap[getConversationId(authUser.uid, u.uid)];
							const isUnread = Array.isArray(conv?.unreadBy) && conv.unreadBy.includes(authUser.uid);
							const online = isUserOnline(u.lastActive);
							const friendTyping = Boolean(conv?.typing?.[u.uid]);
							return (
								<Flex key={u.uid} p={4} gap={3} align={"center"} cursor={"pointer"} bg={selectedUser?.uid === u.uid ? "whiteAlpha.200" : "transparent"} _hover={{ bg: "whiteAlpha.100" }} onClick={() => setSelectedUserId(u.uid)}>
									<Avatar src={u.profilePicURL} size={"md"}>
										{online && <AvatarBadge boxSize='1.1em' bg='green.400' borderColor='black' />}
									</Avatar>
									<VStack align={"start"} spacing={0} flex={1} overflow={"hidden"}>
										<Text fontWeight={"bold"} fontSize={"sm"}>{u.username}</Text>
										{friendTyping ? (
											<Text fontSize={"xs"} color={"blue.300"} fontWeight={"bold"} fontStyle={"italic"}>
												Typing...
											</Text>
										) : (
											<Text fontSize={"xs"} color={isUnread ? "white" : "gray.400"} fontWeight={isUnread ? "bold" : "normal"} noOfLines={1}>
												{conv?.lastMessage || (online ? "Active now" : u.fullName)}
											</Text>
										)}
									</VStack>
									{isUnread && <Box w={"10px"} h={"10px"} borderRadius={"full"} bg={"blue.400"} />}
								</Flex>
							);
						})}
					</VStack>
				)}
			</Box>

			<Flex flex={1} direction={"column"} display={{ base: selectedUser ? "flex" : "none", md: "flex" }}>
				{!selectedUser ? (
					<Flex flex={1} align={"center"} justify={"center"} direction={"column"} gap={2} color={"gray.500"}>
						<Text fontSize={"lg"} fontWeight={"bold"} color={"white"}>Your Messages</Text>
						<Text fontSize={"sm"}>Select a friend on the left to chat or call.</Text>
					</Flex>
				) : (
					<>
						<Flex p={4} borderBottom={"1px solid"} borderColor={"whiteAlpha.300"} align={"center"} justify={"space-between"}>
							<Flex align={"center"} gap={3}>
								<Button size={"xs"} display={{ base: "inline-flex", md: "none" }} onClick={() => setSelectedUserId(null)}>Back</Button>
								<Avatar src={selectedUser.profilePicURL} size={"sm"}>
									{selectedOnline && <AvatarBadge boxSize='1em' bg='green.400' borderColor='black' />}
								</Avatar>
								<VStack align={"start"} spacing={0}>
									<Text fontWeight={"bold"} fontSize={"md"}>{selectedUser.username}</Text>
									<Text fontSize={"11px"} color={isOtherTyping ? "blue.300" : selectedOnline ? "green.400" : "gray.400"} fontWeight={isOtherTyping ? "bold" : "normal"}>
										{isOtherTyping ? "Typing..." : selectedOnline ? "Active now" : selectedUser.lastActive ? `Active ${timeAgo(selectedUser.lastActive)}` : "Offline"}
									</Text>
								</VStack>
							</Flex>
							<Flex gap={1.5} align={"center"}>
								<Button
									size={"xs"}
									colorScheme='purple'
									variant={watchPartyState?.active ? "solid" : "outline"}
									leftIcon={<BsTv />}
									onClick={handleStartOrJoinWatchParty}
								>
									{watchPartyState?.active ? "Join Party" : "Watch Together"}
								</Button>
								<IconButton icon={<BsTelephone size={18} />} aria-label='Audio Call' variant='ghost' onClick={() => startCall("audio")} />
								<IconButton icon={<BsCameraVideo size={20} />} aria-label='Video Call' variant='ghost' onClick={() => startCall("video")} />
							</Flex>
						</Flex>

						{watchPartyState?.active && !isWatchPartyOpen && (
							<Flex bgGradient='linear(to-r, purple.700, pink.600)' px={4} py={2} align={"center"} justify={"space-between"}>
								<Text fontSize={"xs"} fontWeight={"bold"}>
									🍿 Watch Party is LIVE with @{selectedUser.username}!
								</Text>
								<Button size={"xs"} bg={"white"} color={"black"} onClick={() => setIsWatchPartyOpen(true)}>
									Join Now
								</Button>
							</Flex>
						)}

						<VStack flex={1} p={4} spacing={3.5} overflowY={"auto"} align={"stretch"}>
							{messages.map((msg, idx) => {
								const isMe = msg.senderId === authUser.uid;
								const isLastMsg = idx === messages.length - 1;
								const reactionsList = Object.values(msg.reactions || {}).filter(Boolean);

								return (
									<Flex key={msg.id} direction={"column"} align={isMe ? "flex-end" : "flex-start"} position={"relative"}>
										{reactPickerMsgId === msg.id && (
											<Box
												bg={"gray.800"}
												border={"1px solid"}
												borderColor={"whiteAlpha.300"}
												borderRadius={"2xl"}
												p={2}
												mb={1.5}
												boxShadow={"xl"}
												zIndex={15}
												maxW={"270px"}
											>
												<Flex gap={2} align={"center"}>
													{QUICK_REACTIONS.map((emoji) => (
														<Text
															key={emoji}
															fontSize={"lg"}
															cursor={"pointer"}
															_hover={{ transform: "scale(1.25)" }}
															transition={"0.15s"}
															onClick={() => handleReactToMessage(msg, emoji)}
														>
															{emoji}
														</Text>
													))}
													<IconButton
														icon={<BsPlusLg size={12} />}
														size={"xs"}
														borderRadius={"full"}
														bg={"whiteAlpha.200"}
														color={"white"}
														_hover={{ bg: "whiteAlpha.300" }}
														onClick={() => {
															setShowFullEmojiDrawer((prev) => !prev);
															setTimeout(() => customEmojiRef.current?.focus(), 100);
														}}
														aria-label='More emojis'
													/>
												</Flex>

												{showFullEmojiDrawer && (
													<Box mt={2} pt={2} borderTop={"1px solid"} borderColor={"whiteAlpha.200"}>
														<Flex flexWrap={"wrap"} gap={1.5} maxH={"110px"} overflowY={"auto"} mb={2}>
															{ALL_REACTIONS.map((emoji) => (
																<Text
																	key={emoji}
																	fontSize={"md"}
																	cursor={"pointer"}
																	p={0.5}
																	borderRadius={"md"}
																	_hover={{ bg: "whiteAlpha.200", transform: "scale(1.2)" }}
																	onClick={() => handleReactToMessage(msg, emoji)}
																>
																	{emoji}
																</Text>
															))}
														</Flex>
														<Flex
															as='form'
															onSubmit={(e) => {
																e.preventDefault();
																if (customEmojiInput.trim()) handleReactToMessage(msg, customEmojiInput);
															}}
															gap={1}
														>
															<Input
																ref={customEmojiRef}
																size={"xs"}
																placeholder='Any emoji from keyboard...'
																value={customEmojiInput}
																onChange={(e) => {
																	const val = e.target.value;
																	setCustomEmojiInput(val);
																	if (val.trim()) handleReactToMessage(msg, val);
																}}
																bg={"blackAlpha.600"}
																border={"none"}
																borderRadius={"md"}
															/>
														</Flex>
													</Box>
												)}
											</Box>
										)}

										<Flex align={"center"} gap={1.5} flexDirection={isMe ? "row-reverse" : "row"}>
											<Box>
												{msg.sharedMedia && (
													<Box
														maxW={"240px"}
														bg={"gray.800"}
														border={"1px solid"}
														borderColor={"whiteAlpha.300"}
														borderRadius={"xl"}
														overflow={"hidden"}
														mb={msg.text ? 1.5 : 0}
														cursor={"pointer"}
														_hover={{ borderColor: "blue.400" }}
														onClick={() => handleOpenSharedMedia(msg.sharedMedia)}
													>
														<Flex px={3} py={1.5} bg={"blackAlpha.600"} align={"center"} justify={"space-between"}>
															<Text fontSize={"10px"} fontWeight={"bold"} color={"blue.300"}>
																{msg.sharedMedia.type === "reel" ? "🎬 SHARED REEL" : "🖼️ SHARED POST"}
															</Text>
															<Text fontSize={"10px"} color={"gray.400"}>@{msg.sharedMedia.ownerUsername}</Text>
														</Flex>
														<Box position={"relative"}>
															{msg.sharedMedia.thumbnail ? (
																<Image src={msg.sharedMedia.thumbnail} w={"100%"} maxH={"200px"} objectFit={"cover"} />
															) : (
																<Flex h={"120px"} bg={"blackAlpha.700"} align={"center"} justify={"center"}>
																	<BsPlayFill size={36} color='white' />
																</Flex>
															)}
															{msg.sharedMedia.type === "reel" && (
																<Flex position={"absolute"} inset={0} bg={"blackAlpha.300"} align={"center"} justify={"center"}>
																	<Flex w={"42px"} h={"42px"} borderRadius={"full"} bg={"blackAlpha.700"} align={"center"} justify={"center"}>
																		<BsPlayFill size={24} color='white' />
																	</Flex>
																</Flex>
															)}
														</Box>
														<Box p={2.5}>
															<Text fontSize={"xs"} noOfLines={2} color={"gray.200"}>
																{msg.sharedMedia.caption || "Tap to watch & react"}
															</Text>
														</Box>
													</Box>
												)}

																								{(msg.text || msg.attachment) && (
													<Box
														maxW={"280px"}
														bg={msg.senderId === authUser.uid ? "blue.500" : "whiteAlpha.200"}
														color={"white"}
														px={4}
														py={2}
														borderRadius={"18px"}
														cursor={"pointer"}
														onClick={() => handleMessageDoubleTap(msg)}
													>
														{msg.replyTo && (
															<Box bg={"blackAlpha.400"} borderLeft={"3px solid"} borderColor={"blue.300"} px={2.5} py={1} borderRadius={"md"} mb={1.5} fontSize={"xs"}>
																<Text fontWeight={"bold"} color={"blue.200"} fontSize={"10px"}>↩️ {msg.replyTo.senderName}</Text>
																<Text noOfLines={1} opacity={0.85}>{msg.replyTo.preview}</Text>
															</Box>
														)}
														{msg.attachment?.type === "image" && <Image src={msg.attachment.url} borderRadius={"md"} mb={msg.text ? 2 : 0} maxH={"250px"} />}
														{msg.attachment?.type === "video" && (
															msg.attachment.url
																? <video src={msg.attachment.url} controls style={{ maxHeight: "250px", borderRadius: "8px", marginBottom: msg.text ? "8px" : "0" }} />
																: <Button size={"xs"} onClick={() => handleDownloadChunked(msg.attachment)}>Download Video ({msg.attachment.name})</Button>
														)}
														{msg.attachment?.type === "audio" && (
															<audio src={msg.attachment.url} controls style={{ height: "34px", maxWidth: "220px", marginBottom: msg.text ? "6px" : "0" }} />
														)}
														{msg.attachment?.type === "file" && (
															<Flex cursor={"pointer"} onClick={() => handleDownloadChunked(msg.attachment)} align={"center"} gap={2} bg={"blackAlpha.400"} p={2} borderRadius={"md"} mb={msg.text ? 2 : 0}>
																<AiOutlineFile size={20} /><Text fontSize={"xs"} textDecoration={"underline"}>{msg.attachment.name}</Text>
															</Flex>
														)}
														{msg.text && (
															<Text fontSize={"sm"}>
																{msg.text}
																{msg.edited && <Text as='span' fontSize={"10px"} opacity={0.7} ml={1.5}>(edited)</Text>}
															</Text>
														)}
													</Box>
												)}
											</Box>

											<Flex align={"center"} gap={0.5} opacity={0.65} _hover={{ opacity: 1 }}>
												<Box
													cursor={"pointer"}
													fontSize={"14px"}
													px={1}
													onClick={() => {
														if (reactPickerMsgId === msg.id) {
															setReactPickerMsgId(null);
															setShowFullEmojiDrawer(false);
														} else {
															setReactPickerMsgId(msg.id);
															setShowFullEmojiDrawer(false);
															setCustomEmojiInput("");
														}
													}}
													title='React'
												>
													😊
												</Box>
												<IconButton icon={<BsReply size={14} />} size={"xs"} variant='ghost' onClick={() => handleStartReplyMessage(msg)} aria-label='Reply' />
												{isMe && msg.text && !msg.sharedMedia && (
													<IconButton icon={<BsPencil size={12} />} size={"xs"} variant='ghost' onClick={() => handleStartEditMessage(msg)} aria-label='Edit' />
												)}
												{isMe && (
													<IconButton icon={<BsTrash size={12} />} size={"xs"} variant='ghost' color='red.300' onClick={() => handleDeleteMessage(msg)} aria-label='Unsend' />
												)}
											</Flex>

										</Flex>

										{reactionsList.length > 0 && (
											<Flex
												bg={"gray.800"}
												border={"1px solid"}
												borderColor={"whiteAlpha.300"}
												borderRadius={"full"}
												px={2}
												py={0.5}
												mt={-1.5}
												gap={1}
												fontSize={"12px"}
												zIndex={2}
												cursor={"pointer"}
												onClick={() => {
													setReactPickerMsgId(msg.id);
													setShowFullEmojiDrawer(false);
												}}
											>
												{reactionsList.map((r, rIdx) => (
													<Text key={rIdx}>{r}</Text>
												))}
											</Flex>
										)}

										{isMe && isLastMsg && <Text fontSize={"10px"} color={"gray.400"} mt={1} mr={1}>{msg.seen ? "Seen" : "Sent"}</Text>}
									</Flex>
								);
							})}
							{isOtherTyping && (
								<Flex align={"center"} gap={2}>
									<Avatar src={selectedUser.profilePicURL} size={"xs"} />
									<Flex bg={"whiteAlpha.200"} px={3.5} py={2.5} borderRadius={"18px"} gap={1} align={"center"}>
										<Box w={"6px"} h={"6px"} borderRadius={"full"} bg={"gray.300"} style={{ animation: "typingBounce 1.2s infinite ease-in-out 0s" }} />
										<Box w={"6px"} h={"6px"} borderRadius={"full"} bg={"gray.300"} style={{ animation: "typingBounce 1.2s infinite ease-in-out 0.2s" }} />
										<Box w={"6px"} h={"6px"} borderRadius={"full"} bg={"gray.300"} style={{ animation: "typingBounce 1.2s infinite ease-in-out 0.4s" }} />
									</Flex>
								</Flex>
							)}
							<div ref={messagesEndRef} />
						</VStack>
						{attachment && (
							<Flex px={4} py={2} bg={"whiteAlpha.100"} align={"center"} justify={"space-between"}>
								<Flex align={"center"} gap={2}>
									{attachment.type === "image" && <Image src={attachment.url} h={"45px"} borderRadius={"md"} />}
									<Text fontSize={"xs"} color={"gray.300"}>{attachment.name} ({attachment.type})</Text>
								</Flex>
								<CloseButton size={"sm"} onClick={() => setAttachment(null)} />
							</Flex>
						)}
						{replyingTo && (
	<Flex px={4} py={1.5} bg={"whiteAlpha.150"} borderTop={"1px solid"} borderColor={"whiteAlpha.200"} align={"center"} justify={"space-between"}>
		<Box fontSize={"xs"}>
			<Text fontWeight={"bold"} color={"blue.300"}>Replying to @{replyingTo.senderName}</Text>
			<Text noOfLines={1} color={"gray.300"}>{replyingTo.preview}</Text>
		</Box>
		<CloseButton size={"sm"} onClick={() => setReplyingTo(null)} />
	</Flex>
)}
{editingMsg && (
	<Flex px={4} py={1.5} bg={"blue.900"} borderTop={"1px solid"} borderColor={"blue.400"} align={"center"} justify={"space-between"}>
		<Text fontSize={"xs"} fontWeight={"bold"} color={"blue.200"}>✏️ Editing message...</Text>
		<CloseButton size={"sm"} onClick={() => { setEditingMsg(null); setText(""); }} />
	</Flex>
)}

											<Flex as='form' onSubmit={handleSendMessage} p={3} borderTop={"1px solid"} borderColor={"whiteAlpha.300"} gap={2} align={"center"}>
							<input type='file' accept='image/*,video/*' hidden ref={mediaInputRef} onChange={(e) => handleFileSelect(e, "media")} />
							<input type='file' hidden ref={fileInputRef} onChange={(e) => handleFileSelect(e, "file")} />

							{isRecording ? (
								<Flex flex={1} bg={"red.900"} px={4} py={2} borderRadius={"full"} align={"center"} justify={"space-between"}>
									<Flex align={"center"} gap={2}>
										<BsStopCircleFill color='#FC8181' />
										<Text fontSize={"xs"} fontWeight={"bold"} color={"white"}>Recording Voice... {recordingSec}s</Text>
									</Flex>
									<Button size={"xs"} colorScheme='red' leftIcon={<BsSend />} onClick={stopVoiceRecording}>
										Send Voice
									</Button>
								</Flex>
							) : (
								<>
									<IconButton icon={<BsImage />} aria-label='Photo or video' variant='ghost' onClick={() => mediaInputRef.current.click()} />
									<IconButton icon={<BsPaperclip />} aria-label='Attach file' variant='ghost' onClick={() => fileInputRef.current.click()} />
									<IconButton icon={<BsMicFill />} aria-label='Voice Note' variant='ghost' color='pink.300' onClick={startVoiceRecording} />
									<Input ref={inputRef} placeholder={editingMsg ? 'Edit your message...' : 'Message...'} value={text} onChange={handleTextChange} borderRadius={"full"} bg={"whiteAlpha.100"} border={"none"} />
									<IconButton type='submit' icon={<BsSend />} aria-label='Send' colorScheme='blue' borderRadius={"full"} isLoading={isSending} />
								</>
							)}
							</Flex>
					</>
				)}
						</Flex>


			{/* Co-Watch Reels Party Modal */}
			<Modal isOpen={isWatchPartyOpen} onClose={() => setIsWatchPartyOpen(false)} isCentered size={"md"}>
				<ModalOverlay bg={"blackAlpha.900"} />
				<ModalContent bg={"gray.900"} color={"white"} border={"1px solid"} borderColor={"purple.400"} borderRadius={"2xl"} overflow={"hidden"}>
					<ModalHeader fontSize={"sm"} py={2.5} bgGradient='linear(to-r, purple.800, pink.700)'>
						<Flex align={"center"} justify={"space-between"} pr={6}>
							<Text>🍿 Watch Party with @{selectedUser?.username}</Text>
							<Button size={"xs"} colorScheme='red' onClick={handleEndWatchParty}>
								End Party
							</Button>
						</Flex>
					</ModalHeader>
					<ModalCloseButton />
					<ModalBody p={0}>
						<Flex as='form' onSubmit={handleSearchPartyTopic} p={2} bg={"blackAlpha.700"} gap={1.5}>
							<Input
								size={"xs"}
								placeholder='Search topic for party (dance, comedy, songs...)'
								value={partyTopicQuery}
								onChange={(e) => setPartyTopicQuery(e.target.value)}
								bg={"whiteAlpha.100"}
								border={"none"}
								borderRadius={"full"}
							/>
							<IconButton type='submit' icon={<BsSearch />} size={"xs"} colorScheme='purple' borderRadius={"full"} isLoading={isLoadingParty} aria-label='Search party reels' />
						</Flex>

						<Box h={"370px"} bg={"black"} position={"relative"}>
							{isLoadingParty ? (
								<Flex h={"100%"} align={"center"} justify={"center"}><Spinner size={"lg"} color='purple.400' /></Flex>
							) : currentPartyReel?.isYouTube ? (
								<iframe
									key={currentPartyReel.videoId}
									src={`${YT_EMBED_BASE}/${currentPartyReel.videoId}?autoplay=1&rel=0&origin=${encodeURIComponent(window.location.origin)}`}
									title='Watch Party Reel'
									referrerPolicy='strict-origin-when-cross-origin'
									allow='autoplay; encrypted-media; fullscreen'
									style={{ width: "100%", height: "100%", border: "none" }}
								/>
							) : currentPartyReel?.videoURL ? (
								<video
									key={currentPartyReel.id}
									src={currentPartyReel.videoURL}
									controls
									autoPlay
									loop
									playsInline
									style={{ width: "100%", height: "100%", objectFit: "contain" }}
								/>
							) : (
								<Flex h={"100%"} align={"center"} justify={"center"} color={"gray.400"}>
									<Text fontSize={"xs"}>Search any topic above to load Reels!</Text>
								</Flex>
							)}

							{partyReelsList.length > 1 && (
								<>
									<IconButton
										icon={<BsChevronLeft />}
										size={"sm"}
										borderRadius={"full"}
										position={"absolute"}
										left={2}
										top={"50%"}
										transform={"translateY(-50%)"}
										bg={"blackAlpha.800"}
										color={"white"}
										onClick={() => handleChangePartyReel(syncedPartyIdx - 1)}
										aria-label='Previous Party Reel'
										zIndex={5}
									/>
									<IconButton
										icon={<BsChevronRight />}
										size={"sm"}
										borderRadius={"full"}
										position={"absolute"}
										right={2}
										top={"50%"}
										transform={"translateY(-50%)"}
										bg={"blackAlpha.800"}
										color={"white"}
										onClick={() => handleChangePartyReel(syncedPartyIdx + 1)}
										aria-label='Next Party Reel'
										zIndex={5}
									/>
								</>
							)}

							{floatingReaction && (
								<VStack
									position={"absolute"}
									bottom={10}
									right={6}
									spacing={0}
									zIndex={8}
									pointerEvents={"none"}
									style={{ animation: "partyFloat 1.5s ease-out forwards" }}
								>
									<Text fontSize={"36px"}>{floatingReaction.emoji}</Text>
									<Text fontSize={"10px"} bg={"blackAlpha.800"} px={1.5} borderRadius={"full"}>
										@{floatingReaction.sender}
									</Text>
								</VStack>
							)}
						</Box>

						<Box p={3}>
							<Flex justify={"space-between"} align={"center"} mb={2}>
								<Text fontSize={"xs"} fontWeight={"bold"} color={"purple.300"} noOfLines={1} maxW={"60%"}>
									@{currentPartyReel?.username || "reels"} • {partyReelsList.length > 0 ? `${syncedPartyIdx + 1}/${partyReelsList.length}` : "0/0"}
								</Text>
								<Flex gap={1.5}>
									{["❤️", "😂", "🔥", "😮", "👏"].map((em) => (
										<Text
											key={em}
											fontSize={"md"}
											cursor={"pointer"}
											_hover={{ transform: "scale(1.25)" }}
											onClick={() => handleSendPartyReaction(em)}
										>
											{em}
										</Text>
									))}
								</Flex>
							</Flex>

							<VStack align={"stretch"} spacing={1} maxH={"85px"} overflowY={"auto"} bg={"blackAlpha.500"} p={2} borderRadius={"md"} mb={2}>
								{partyChatMessages.length === 0 ? (
									<Text fontSize={"11px"} color={"gray.500"}>Send a live reaction or message while watching together!</Text>
								) : (
									partyChatMessages.map((m) => (
										<Text key={m.id} fontSize={"xs"}>
											<Text as='span' fontWeight={"bold"} color={"pink.300"} mr={1.5}>@{m.sender}:</Text>
											{m.text}
										</Text>
									))
								)}
							</VStack>

							<Flex as='form' onSubmit={handleSendPartyChat} gap={2}>
								<Input
									size={"xs"}
									placeholder='Live party chat...'
									value={partyChatText}
									onChange={(e) => setPartyChatText(e.target.value)}
									bg={"whiteAlpha.100"}
									border={"none"}
									borderRadius={"full"}
								/>
								<IconButton type='submit' icon={<BsSend />} size={"xs"} colorScheme='purple' borderRadius={"full"} aria-label='Send party chat' />
							</Flex>
						</Box>
					</ModalBody>
				</ModalContent>
			</Modal>

			{/* Shared Reel Viewer & Reaction Modal */}
			<Modal isOpen={!!openedSharedReel} onClose={() => setOpenedSharedReel(null)} isCentered size={"md"}>
				<ModalOverlay bg={"blackAlpha.900"} />
				<ModalContent bg={"gray.900"} color={"white"} border={"1px solid"} borderColor={"whiteAlpha.300"} borderRadius={"2xl"} overflow={"hidden"}>
					<ModalHeader fontSize={"sm"} py={2.5} borderBottom={"1px solid"} borderColor={"whiteAlpha.200"}>
						🎬 Reel by @{openedSharedReel?.ownerUsername}
					</ModalHeader>
					<ModalCloseButton />
					<ModalBody p={0}>
						<Box h={"420px"} bg={"black"} position={"relative"}>
							{openedSharedReel?.isYouTube ? (
								<iframe
									src={`${YT_EMBED_BASE}/${openedSharedReel.videoId}?autoplay=1&rel=0&origin=${encodeURIComponent(window.location.origin)}`}
									title='Shared Reel'
									referrerPolicy='strict-origin-when-cross-origin'
									allow='autoplay; encrypted-media; fullscreen'
									style={{ width: "100%", height: "100%", border: "none" }}
								/>
							) : isLoadingSharedReel ? (
								<Flex h={"100%"} align={"center"} justify={"center"}><Spinner /></Flex>
							) : openedReelData?.videoURL ? (
								<video
									src={openedReelData.videoURL}
									controls
									autoPlay
									loop
									playsInline
									style={{ width: "100%", height: "100%", objectFit: "contain" }}
								/>
							) : (
								<Flex h={"100%"} align={"center"} justify={"center"} color={"gray.400"}>
									<Text fontSize={"sm"}>This reel is no longer available.</Text>
								</Flex>
							)}
						</Box>

						<Box p={3.5}>
							<Flex align={"center"} justify={"space-between"} mb={2}>
								<Text fontSize={"xs"} color={"gray.200"} noOfLines={2} flex={1} mr={2}>
									{openedReelData?.caption || openedSharedReel?.caption}
								</Text>
								<Flex align={"center"} gap={1.5}>
									<IconButton
										icon={isOpenedReelLiked ? <BsHeartFill color='#F56565' size={18} /> : <BsHeart size={18} />}
										size={"sm"}
										variant='ghost'
										onClick={handleLikeOpenedReel}
										aria-label='Like reel'
									/>
									<Text fontSize={"xs"} fontWeight={"bold"}>{openedReelLikesCount}</Text>
								</Flex>
							</Flex>

							<VStack align={"stretch"} spacing={1.5} maxH={"110px"} overflowY={"auto"} mb={2.5} bg={"blackAlpha.400"} p={2} borderRadius={"md"}>
								{openedReelComments.length === 0 ? (
									<Text fontSize={"11px"} color={"gray.500"}>No comments yet. Be the first to react!</Text>
								) : (
									openedReelComments.map((c, idx) => (
										<Text key={c.id || idx} fontSize={"xs"}>
											<Text as='span' fontWeight={"bold"} mr={1.5}>{c.username}:</Text>
											{c.text}
										</Text>
									))
								)}
							</VStack>

							<Flex as='form' onSubmit={handleCommentOpenedReel} gap={2}>
								<Input
									size={"sm"}
									placeholder='Comment on this reel...'
									value={reelCommentText}
									onChange={(e) => setReelCommentText(e.target.value)}
									bg={"whiteAlpha.100"}
									border={"none"}
									borderRadius={"full"}
								/>
								<IconButton type='submit' icon={<BsSend />} size={"sm"} colorScheme='blue' borderRadius={"full"} aria-label='Send comment' />
							</Flex>
						</Box>
					</ModalBody>
				</ModalContent>
			</Modal>

			{activeCall && (
				<CallModal
					isOpen={!!activeCall}
					onClose={() => setActiveCall(null)}
					callId={activeCall.callId}
					callType={activeCall.callType}
					isCaller={activeCall.isCaller}
					otherUser={activeCall.otherUser}
					authUser={authUser}
				/>
			)}
		</Flex>
	);
};

export default ChatPage;
