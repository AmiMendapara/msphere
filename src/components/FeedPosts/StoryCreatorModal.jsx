import {
	Avatar,
	Badge,
	Box,
	Button,
	Flex,
	Grid,
	IconButton,
	Image,
	Input,
	Modal,
	ModalBody,
	ModalContent,
	ModalOverlay,
	Slider,
	SliderFilledTrack,
	SliderThumb,
	SliderTrack,
	Text,
	VStack,
} from "@chakra-ui/react";
import { useEffect, useRef, useState } from "react";
import { addDoc, arrayUnion, collection, doc, getDocs, query, updateDoc, where } from "firebase/firestore";
import { firestore } from "../../firebase/firebase";
import useShowToast from "../../hooks/useShowToast";
import {
	BsAt,
	BsBrush,
	BsChevronLeft,
	BsChevronRight,
	BsDownload,
	BsEmojiSmile,
	BsMusicNoteBeamed,
	BsStars,
	BsTextCenter,
	BsTextLeft,
	BsTextRight,
} from "react-icons/bs";

export const FONT_STYLES = [
	{ name: "DIRECTIONAL", fontFamily: "system-ui, sans-serif", fontWeight: "800", fontStyle: "normal", letterSpacing: "0.5px" },
	{ name: "Literature", fontFamily: "Georgia, serif", fontWeight: "600", fontStyle: "italic" },
	{ name: "Modern", fontFamily: "'Trebuchet MS', sans-serif", fontWeight: "700", fontStyle: "normal", letterSpacing: "1px" },
	{ name: "Signature", fontFamily: "'Brush Script MT', Georgia, serif", fontWeight: "500", fontStyle: "italic" },
	{ name: "Poster", fontFamily: "Impact, system-ui, sans-serif", fontWeight: "900", fontStyle: "normal", letterSpacing: "1.5px" },
	{ name: "Bubble", fontFamily: "system-ui, sans-serif", fontWeight: "900", fontStyle: "normal", letterSpacing: "1px" },
	{ name: "Classic", fontFamily: "system-ui, sans-serif", fontWeight: "700", fontStyle: "normal" },
];

export const TEXT_EFFECTS = [
	{ name: "None", shadow: "0 2px 6px rgba(0,0,0,0.8)", extra: {} },
	{ name: "Sparkle ✨", shadow: "0 0 8px #FFF, 0 0 18px #38BDF8, 0 0 28px #EC4899", extra: {} },
	{ name: "Neon 💖", shadow: "0 0 6px #FF007F, 0 0 16px #FF007F, 0 0 30px #FF007F", extra: {} },
	{ name: "Shimmer 🌟", shadow: "0 0 10px #FDE047, 0 0 22px #F59E0B", extra: {} },
	{ name: "Pixel 👾", shadow: "2px 2px 0px #000", extra: { fontFamily: "'Courier New', monospace", letterSpacing: "3px", textTransform: "uppercase" } },
	{ name: "Arcade 🕹️", shadow: "2px 2px 0px #EC4899, -2px -2px 0px #06B6D4", extra: {} },
];

export const TEXT_ANIMS = [
	{ id: "none", name: "None" },
	{ id: "pop", name: "Pop 💥" },
	{ id: "jump", name: "Jump 🦘" },
	{ id: "typewriter", name: "Typewriter ⌨️" },
	{ id: "pulse", name: "Pulse 💓" },
];

const TEXT_COLORS = [
	"#FFFFFF", "#000000", "#F8FAFC", "#94A3B8", "#334155",
	"#EF4444", "#F97316", "#F59E0B", "#EAB308", "#FDE047",
	"#84CC16", "#22C55E", "#10B981", "#14B8A6", "#06B6D4",
	"#0EA5E9", "#3B82F6", "#6366F1", "#8B5CF6", "#A855F7",
	"#D946EF", "#EC4899", "#F43F5E", "#FDA4AF", "#FBCFE8",
	"#DDD6FE", "#BAE6FD", "#A7F3D0",
];

export const STORY_FILTERS = [
	{ name: "Normal", css: "none", layout: "single", frame: "none", anim: "none" },
	{ name: "Paris", css: "brightness(1.08) contrast(0.95) saturate(1.15) sepia(0.12)", layout: "single", frame: "none", anim: "none" },
	{ name: "Los Angeles", css: "contrast(1.15) saturate(1.35) brightness(1.05)", layout: "single", frame: "none", anim: "none" },
	{ name: "Tokyo", css: "contrast(1.2) saturate(0.85) hue-rotate(-10deg)", layout: "single", frame: "none", anim: "none" },
	{ name: "Golden Hour", css: "sepia(0.35) saturate(1.5) brightness(1.06)", layout: "single", frame: "none", anim: "none" },
	{ name: "Vintage 90s", css: "sepia(0.28) contrast(0.9) brightness(1.04) saturate(1.25)", layout: "single", frame: "none", anim: "none" },
	{ name: "Moody Dark", css: "contrast(1.3) brightness(0.85) saturate(0.8)", layout: "single", frame: "none", anim: "none" },
	{ name: "Rose Glow", css: "brightness(1.08) saturate(1.25) hue-rotate(-18deg)", layout: "single", frame: "none", anim: "none" },
	{ name: "Cool Teal", css: "contrast(1.12) saturate(1.15) hue-rotate(15deg)", layout: "single", frame: "none", anim: "none" },
	{ name: "Cyberpunk", css: "saturate(1.7) hue-rotate(25deg) contrast(1.2)", layout: "single", frame: "none", anim: "none" },
	{ name: "B&W Noir", css: "grayscale(1) contrast(1.35)", layout: "single", frame: "none", anim: "none" },
	{ name: "📰 Magazine", css: "contrast(1.15) saturate(1.2)", layout: "single", frame: "magazine", anim: "none" },
	{ name: "📮 Stamp", css: "sepia(0.2) contrast(1.08)", layout: "single", frame: "stamp", anim: "none" },
	{ name: "🤍 Heart Frame", css: "brightness(1.06) saturate(1.2)", layout: "single", frame: "heart", anim: "none" },
	{ name: "📸 Polaroid", css: "brightness(1.05) contrast(1.05)", layout: "single", frame: "polaroid", anim: "none" },
	{ name: "🌈 Neon Frame", css: "saturate(1.25) contrast(1.1)", layout: "single", frame: "neon", anim: "none" },
	{ name: "🎬 Cinema", css: "contrast(1.2) saturate(0.9)", layout: "single", frame: "cinema", anim: "none" },
	{ name: "🪞 2-Split", css: "contrast(1.08) saturate(1.15)", layout: "split2", frame: "none", anim: "none" },
	{ name: "🎞️ 3-Strip", css: "sepia(0.18) contrast(1.1)", layout: "strip3", frame: "film", anim: "none" },
	{ name: "⊞ 4-Grid", css: "saturate(1.2)", layout: "grid4", frame: "none", anim: "none" },
	{ name: "💖 Hearts", css: "brightness(1.05) saturate(1.2)", layout: "single", frame: "none", anim: "hearts" },
	{ name: "✨ Sparkles", css: "brightness(1.08) contrast(1.05)", layout: "single", frame: "none", anim: "sparkles" },
	{ name: "❄️ Snowfall", css: "brightness(1.05) hue-rotate(10deg)", layout: "single", frame: "none", anim: "snow" },
];

export const StoryMediaRenderer = ({ media, effectObj, maxH = "470px" }) => {
	if (!media) return null;
	const ef = effectObj || STORY_FILTERS[0];
	const particles =
		ef.anim === "hearts"
			? ["❤️", "💖", "💕", "💗", "💓", "💞"]
			: ef.anim === "sparkles"
			? ["✨", "⭐", "🌟", "💫", "✨", "⭐"]
			: ef.anim === "snow"
			? ["❄️", "❅", "❆", "❄️", "❅", "❆"]
			: [];

	const frameStyle =
		ef.frame === "polaroid"
			? { border: "14px solid #FFFFFF", borderBottomWidth: "46px", borderRadius: "6px", boxShadow: "0 10px 25px rgba(0,0,0,0.8)" }
			: ef.frame === "neon"
			? { border: "4px solid #EC4899", boxShadow: "0 0 18px #EC4899, inset 0 0 18px #06B6D4", borderRadius: "16px" }
			: ef.frame === "cinema"
			? { borderTop: "28px solid #000", borderBottom: "28px solid #000", borderLeft: "8px dashed #fff", borderRight: "8px dashed #fff" }
			: ef.frame === "film"
			? { borderLeft: "6px dashed rgba(255,255,255,0.7)", borderRight: "6px dashed rgba(255,255,255,0.7)", padding: "4px" }
			: ef.frame === "stamp"
			? { border: "10px dotted #F8FAFC", borderRadius: "8px", padding: "6px", background: "#1E293B", boxShadow: "0 8px 20px rgba(0,0,0,0.7)" }
			: ef.frame === "magazine"
			? { border: "3px solid #FDE047", borderRadius: "4px" }
			: ef.frame === "heart"
			? { borderRadius: "50% 50% 45% 45% / 40% 40% 60% 60%", border: "5px solid #F43F5E", boxShadow: "0 0 20px rgba(244,63,94,0.6)" }
			: {};

	const renderSingle = (key = 0, extraStyle = {}) =>
		media.type === "image" ? (
			<Image key={key} src={media.url} w={"100%"} h={"100%"} maxH={maxH} objectFit={"cover"} filter={ef.css} pointerEvents={"none"} style={extraStyle} />
		) : (
			<video key={key} src={media.url} autoPlay loop muted playsInline style={{ width: "100%", height: "100%", maxHeight: maxH, objectFit: "cover", filter: ef.css, ...extraStyle }} />
		);

	return (
		<Box position={"relative"} w={"100%"} h={maxH} display={"flex"} alignItems={"center"} justifyContent={"center"} overflow={"hidden"} style={frameStyle}>
			{ef.frame === "magazine" && (
				<Box position={"absolute"} top={2} left={0} right={0} textAlign={"center"} zIndex={4} pointerEvents={"none"}>
					<Text fontFamily={"Georgia, serif"} fontSize={"26px"} fontWeight={"900"} letterSpacing={"4px"} color={"#FDE047"} textShadow={"0 2px 10px rgba(0,0,0,0.95)"}>
						MSPHERE
					</Text>
					<Text fontSize={"9px"} letterSpacing={"2px"} color={"white"} bg={"blackAlpha.700"} display={"inline-block"} px={2} borderRadius={"sm"}>
						EXCLUSIVE EDITION • {new Date().getFullYear()}
					</Text>
				</Box>
			)}

			{ef.layout === "split2" ? (
				<Grid templateColumns={"1fr 1fr"} gap={1} w={"100%"} h={"100%"}>
					{renderSingle(1)}
					{renderSingle(2, { transform: "scaleX(-1)" })}
				</Grid>
			) : ef.layout === "strip3" ? (
				<Grid templateRows={"repeat(3, 1fr)"} gap={1.5} w={"82%"} h={"96%"}>
					{renderSingle(1)}
					{renderSingle(2)}
					{renderSingle(3)}
				</Grid>
			) : ef.layout === "grid4" ? (
				<Grid templateColumns={"1fr 1fr"} templateRows={"1fr 1fr"} gap={1} w={"100%"} h={"100%"}>
					{renderSingle(1)}
					{renderSingle(2, { transform: "scaleX(-1)" })}
					{renderSingle(3, { transform: "scaleX(-1)" })}
					{renderSingle(4)}
				</Grid>
			) : media.type === "image" ? (
				<Image src={media.url} maxH={maxH} objectFit={"contain"} filter={ef.css} pointerEvents={"none"} />
			) : (
				<video src={media.url} controls autoPlay muted playsInline style={{ maxHeight: maxH, filter: ef.css }} />
			)}

			{particles.length > 0 && (
				<Box position={"absolute"} inset={0} pointerEvents={"none"} overflow={"hidden"} zIndex={5}>
					<style>{`@keyframes floatUpDown { 0% { transform: translateY(0px) scale(0.9); opacity: 0.85; } 50% { transform: translateY(-22px) scale(1.15); opacity: 1; } 100% { transform: translateY(0px) scale(0.9); opacity: 0.85; } }`}</style>
					{particles.map((p, i) => (
						<Text
							key={i}
							position={"absolute"}
							left={`${12 + i * 15}%`}
							top={`${15 + ((i * 23) % 65)}%`}
							fontSize={"22px"}
							style={{ animation: `floatUpDown ${2 + (i % 3) * 0.6}s ease-in-out infinite` }}
						>
							{p}
						</Text>
					))}
				</Box>
			)}
		</Box>
	);
};



const WAVE_BARS = Array.from({ length: 24 }, (_, i) => 10 + ((i * 7) % 18));



export const DEFAULT_POS = {
	sticker: { x: 75, y: 24 },
	mention: { x: 26, y: 22 },
	hashtag: { x: 26, y: 32 },
	music: { x: 46, y: 26 },
	countdown: { x: 46, y: 42 },
	poll: { x: 46, y: 56 },
	question: { x: 46, y: 68 },
	text: { x: 46, y: 50 },
	quiz: { x: 50, y: 60 },
};

export const formatCountdown = (targetMs) => {
	if (!targetMs) return "00d : 00h : 00m : 00s";
	const diff = Math.max(0, targetMs - Date.now());
	if (diff === 0) return "🎉 TIME'S UP!";
	const d = Math.floor(diff / (1000 * 60 * 60 * 24));
	const h = Math.floor((diff / (1000 * 60 * 60)) % 24);
	const m = Math.floor((diff / 1000 / 60) % 60);
	const s = Math.floor((diff / 1000) % 60);
	return `${String(d).padStart(2, "0")}d : ${String(h).padStart(2, "0")}h : ${String(m).padStart(2, "0")}m : ${String(s).padStart(2, "0")}s`;
};
const StoryCreatorModal = ({ isOpen, onClose, selectedMedia, setSelectedMedia, authUser }) => {
	const showToast = useShowToast();

	const [mode, setMode] = useState("none");
	const [stickerTab, setStickerTab] = useState("gif");

	const [caption, setCaption] = useState("");
	const [fontIdx, setFontIdx] = useState(0);
	const [textColor, setTextColor] = useState("#FFFFFF");
	const [textSize, setTextSize] = useState(20);
	const [textAlign, setTextAlign] = useState("center");
	const [textBgMode, setTextBgMode] = useState(0);
	const [textSparkle, setTextSparkle] = useState(false);
		const [textTab, setTextTab] = useState("font"); // "font" | "color" | "anim" | "effect"
	const [textEffectIdx, setTextEffectIdx] = useState(0);
	const [textAnim, setTextAnim] = useState("none");


	const [selectedSong, setSelectedSong] = useState(null);
	const [songStartSec, setSongStartSec] = useState(11);
	const [songDuration, setSongDuration] = useState(30); 
		const [songClipLen, setSongClipLen] = useState(15);
	const [musicColorIdx, setMusicColorIdx] = useState(0);
		const [songLyrics, setSongLyrics] = useState([]);
				const [selectedLyricIdx, setSelectedLyricIdx] = useState(0);
	const [lockedLyricLineIdx, setLockedLyricLineIdx] = useState(null);
	const [currentPlaybackSec, setCurrentPlaybackSec] = useState(0);

	const getActiveLyricIndex = (sec) => {
		if (!songLyrics.length) return 0;
		const baseLineIdx = lockedLyricLineIdx !== null ? lockedLyricLineIdx : 0;
		const baseLineTime = songLyrics[baseLineIdx]?.time || 0;
		const elapsedSinceStart = Math.max(0, sec - songStartSec);
		const targetTime = baseLineTime + elapsedSinceStart;

		let activeIdx = baseLineIdx;
		for (let i = baseLineIdx; i < songLyrics.length; i++) {
			if (songLyrics[i].time <= targetTime) activeIdx = i;
			else break;
		}
		return Math.min(songLyrics.length - 1, Math.max(0, activeIdx));
	};

	const liveLyricIdx = getActiveLyricIndex(currentPlaybackSec);



						const fetchSongLyrics = async (trackName, artistName) => {
		setSongLyrics([]);
		try {
			const cleanTitle = trackName.replace(/\(.*?\)|\[.*?\]|-.*$/g, "").trim();
			const cleanArtist = artistName.split(",")[0].split("&")[0].trim();
			const host = ["https://lrclib.net", "api", "get"].join("/");
			const url = `${host}?track_name=${encodeURIComponent(cleanTitle)}&artist_name=${encodeURIComponent(cleanArtist)}`;
			const res = await fetch(url);
			if (!res.ok) return;
			const data = await res.json();

			if (data?.syncedLyrics) {
				const parsed = [];
				data.syncedLyrics.split("\n").forEach((line) => {
					const match = line.match(/\[(\d+):(\d+(?:\.\d+)?)\](.*)/);
					if (match && match[3].trim()) {
						const sec = parseInt(match[1], 10) * 60 + parseFloat(match[2]);
						parsed.push({ time: sec, text: match[3].trim() });
					}
				});
				if (parsed.length > 0) {
					setSongLyrics(parsed);
					return;
				}
			}

			const raw = data?.plainLyrics || "";
			if (raw) {
				const allLines = raw
					.split("\n")
					.map((l) => l.replace(/\[.*?\]/g, "").trim())
					.filter((l) => l.length > 2)
					.map((text, idx) => ({ time: idx * 2.5, text }));
				setSongLyrics(allLines);
			}
		} catch (e) {
			setSongLyrics([]);
		}
	};





	const MUSIC_COLORS = ["#FFFFFF", "#FDE047", "#F472B6", "#38BDF8", "#4ADE80", "#FB923C"];

	
	const [musicStyle, setMusicStyle] = useState(1);
	const [songQuery, setSongQuery] = useState("");
	const [songResults, setSongResults] = useState([]);
	const [isSearchingSong, setIsSearchingSong] = useState(false);

	const [filterIdx, setFilterIdx] = useState(0);
	const [gifQuery, setGifQuery] = useState("");
	const [liveStickers, setLiveStickers] = useState([]);
	const [isStickerLoading, setIsStickerLoading] = useState(false);
	const [selectedGif, setSelectedGif] = useState(null);

	const [hashtagText, setHashtagText] = useState("");
	const [pollQuestion, setPollQuestion] = useState("");
		const [quizQuestion, setQuizQuestion] = useState("");
	const [quizOptions, setQuizOptions] = useState(["", "", ""]);
	const [quizCorrectIdx, setQuizCorrectIdx] = useState(0);

	const [questionPrompt, setQuestionPrompt] = useState("");
	const [countdownTitle, setCountdownTitle] = useState("");
	const [countdownTarget, setCountdownTarget] = useState("");
	const [, setClockTick] = useState(0);

	const [friendsList, setFriendsList] = useState([]);
	const [mentionedUser, setMentionedUser] = useState(null);

	const drawCanvasRef = useRef(null);
	const [isDrawing, setIsDrawing] = useState(false);
	const [drawColor, setDrawColor] = useState("#EC4899");
	const [drawingDataUrl, setDrawingDataUrl] = useState("");
		const [dualPhotoUrl, setDualPhotoUrl] = useState("");
	const [dualLayout, setDualLayout] = useState("pip"); // "pip" | "split"
	const [dualPos, setDualPos] = useState({ x: 24, y: 24 });
		const SNAP_PROPS = [
		{ id: "glasses", icon: "🕶️", label: "Cool Shades" },
		{ id: "crown", icon: "👑", label: "Royal Crown" },
		{ id: "hearts", icon: "🥰", label: "Heart Halo" },
		{ id: "butterfly", icon: "🦋", label: "Butterfly" },
		{ id: "bunny", icon: "🐰", label: "Bunny Ears" },
		{ id: "party", icon: "🥳", label: "Party Vibe" },
		{ id: "fire", icon: "🔥", label: "On Fire" },
		{ id: "angel", icon: "😇", label: "Angel Ring" },
	];
	const [snapProp, setSnapProp] = useState(null);
	const [propPos, setPropPos] = useState({ x: 50, y: 35 });
	const [propSize, setPropSize] = useState(64);

	const dualInputRef = useRef(null);


	const [pos, setPos] = useState(DEFAULT_POS);
	const [dragKey, setDragKey] = useState(null);
	const boxRef = useRef(null);
	const songInputRef = useRef(null);
	const previewAudioRef = useRef(null);
			useEffect(() => {
		const audio = previewAudioRef.current;
		if (!audio || !selectedSong) return;
		const onTimeUpdate = () => {
			setCurrentPlaybackSec(audio.currentTime);
			if (audio.currentTime < songStartSec || audio.currentTime >= songStartSec + songClipLen) {
				audio.currentTime = songStartSec;
			}
		};
		audio.addEventListener("timeupdate", onTimeUpdate);
		return () => audio.removeEventListener("timeupdate", onTimeUpdate);
	}, [selectedSong, songStartSec, songClipLen]);

		useEffect(() => {
		if (!selectedSong?.youtubeId) return;
		setCurrentPlaybackSec(songStartSec);
		const ytTimer = setInterval(() => {
			setCurrentPlaybackSec((prev) => (prev + 0.5 >= songStartSec + songClipLen ? songStartSec : prev + 0.5));
		}, 500);
		return () => clearInterval(ytTimer);
	}, [selectedSong?.youtubeId, songStartSec, songClipLen]);


	const [isUploading, setIsUploading] = useState(false);

	useEffect(() => {
		const timer = setInterval(() => setClockTick((t) => t + 1), 1000);
		return () => clearInterval(timer);
	}, []);

	useEffect(() => {
		if (!isOpen) return;
		setMode("none");
		setCaption("");
		setFontIdx(0);
		setTextColor("#FFFFFF");
		setTextSize(20);
		setTextAlign("center");
		setTextBgMode(0);
		setTextSparkle(false);
		setSelectedSong(null);
		setSongStartSec(11);
		setMusicStyle(1);
		setFilterIdx(0);
		setSelectedGif(null);
		setHashtagText("");
		setPollQuestion("");
		setQuestionPrompt("");
		setCountdownTitle("");
		setCountdownTarget("");
		setMentionedUser(null);
		setDrawingDataUrl("");
		setPos(DEFAULT_POS);

		if (authUser) {
			const ids = [...new Set([...(authUser.following || []), ...(authUser.followers || [])])].filter((id) => id !== authUser.uid);
			if (ids.length > 0) {
				getDocs(query(collection(firestore, "users"), where("uid", "in", ids.slice(0, 30)))).then((snap) => {
					const list = [];
					snap.forEach((d) => list.push(d.data()));
					setFriendsList(list);
				}).catch(() => {});
			}
		}
	}, [isOpen, authUser]);

	const searchRealStickers = async (q) => {
		const term = (q || gifQuery || "simple aesthetic").trim();
		setIsStickerLoading(true);
		try {
			const host = ["https://api", "giphy", "com/v1/stickers/search"].join(".");
			const res = await fetch(`${host}?api_key=sXpGFDGZs0Dv1mmNFvYaGUvYwKX0PWIh&q=${encodeURIComponent(term)}&limit=18&rating=g`);
			const data = await res.json();
			const urls = (data.data || []).map((item) => item.images?.fixed_height_small?.url).filter(Boolean);
			setLiveStickers(urls);
		} catch (e) { console.error(e); }
		finally { setIsStickerLoading(false); }
	};

		const YT_API_KEY = "AIzaSyA7Wnim5W1SK7D6lnrrcLsohHxsYPT9IhA";

			const handleSearchSongs = async () => {
		if (!songQuery.trim()) return;
		setIsSearchingSong(true);
		try {
			// 1. Clean single tracks from iTunes (No 1-hour mixes!)
			const itunesHost = ["https://itunes", "apple", "com/search"].join(".");
			const res = await fetch(`${itunesHost}?term=${encodeURIComponent(songQuery)}&country=IN&media=music&entity=song&limit=15`);
			const data = await res.json();
			setSongResults(data.results || []);
		} catch (e) {
			showToast("Error", "Could not search songs", "error");
		} finally {
			setIsSearchingSong(false);
		}
	};


	

	const handleSelectSongFile = (e) => {
		const file = e.target.files?.[0];
		if (!file) return;
		if (file.size > 400 * 1024) { showToast("Song too large", "Select audio smaller than 400 KB.", "error"); e.target.value = ""; return; }
		const reader = new FileReader();
		reader.onload = () => {
			setSelectedSong({ url: reader.result, name: file.name, artist: "Device Audio", art: "" });
			setSongStartSec(0);
		};
		reader.readAsDataURL(file);
		e.target.value = "";
	};
		const handleSelectDualPhoto = (e) => {
		const file = e.target.files?.[0];
		if (!file) return;
		const reader = new FileReader();
		reader.onload = () => {
			const img = new window.Image();
			img.src = reader.result;
			img.onload = () => {
				const canvas = document.createElement("canvas");
				const scale = Math.min(1, 500 / img.width);
				canvas.width = img.width * scale;
				canvas.height = img.height * scale;
				canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
				setDualPhotoUrl(canvas.toDataURL("image/jpeg", 0.7));
			};
		};
		reader.readAsDataURL(file);
		e.target.value = "";
	};


		const onDrag = (e) => {
		if (!dragKey || !boxRef.current) return;
		const r = boxRef.current.getBoundingClientRect();
		const cx = e.touches ? e.touches[0].clientX : e.clientX;
		const cy = e.touches ? e.touches[0].clientY : e.clientY;
		const nx = Math.min(88, Math.max(12, Math.round(((cx - r.left) / r.width) * 100)));
		const ny = Math.min(88, Math.max(12, Math.round(((cy - r.top) / r.height) * 100)));
		if (dragKey === "dual") {
			setDualPos({ x: nx, y: ny });
			return;
		}
				if (dragKey === "prop") {
			setPropPos({ x: nx, y: ny });
			return;
		}

		setPos((p) => ({
			...p,
			[dragKey]: { x: nx, y: ny },
		}));
	};


	const startDraw = (e) => {
		if (mode !== "draw" || !drawCanvasRef.current) return;
		const canvas = drawCanvasRef.current;
		const rect = canvas.getBoundingClientRect();
		const cx = e.touches ? e.touches[0].clientX : e.clientX;
		const cy = e.touches ? e.touches[0].clientY : e.clientY;
		const ctx = canvas.getContext("2d");
		ctx.strokeStyle = drawColor;
		ctx.lineWidth = 4;
		ctx.lineCap = "round";
		ctx.beginPath();
		ctx.moveTo(cx - rect.left, cy - rect.top);
		setIsDrawing(true);
	};

	const moveDraw = (e) => {
		if (!isDrawing || mode !== "draw" || !drawCanvasRef.current) return;
		const canvas = drawCanvasRef.current;
		const rect = canvas.getBoundingClientRect();
		const cx = e.touches ? e.touches[0].clientX : e.clientX;
		const cy = e.touches ? e.touches[0].clientY : e.clientY;
		const ctx = canvas.getContext("2d");
		ctx.lineTo(cx - rect.left, cy - rect.top);
		ctx.stroke();
	};

	const endDraw = () => {
		if (!isDrawing || !drawCanvasRef.current) return;
		setIsDrawing(false);
		setDrawingDataUrl(drawCanvasRef.current.toDataURL("image/png"));
	};

	const handleSaveImage = () => {
		if (!selectedMedia?.url) return;
		const a = document.createElement("a");
		a.href = selectedMedia.url;
		a.download = `MSphere_Story_${Date.now()}.${selectedMedia.type === "video" ? "webm" : "jpg"}`;
		a.click();
		showToast("Saved", "Saved to device!", "success");
	};

	const handleUploadStory = async (closeFriendsOnly = false) => {
		if (!selectedMedia || isUploading) return;
		setIsUploading(true);
		const countdownMs = countdownTarget ? new Date(countdownTarget).getTime() : 0;
		try {
			await addDoc(collection(firestore, "stories"), {
				userId: authUser.uid,
				username: authUser.username,
				profilePicURL: authUser.profilePicURL || "",
				imageURL: selectedMedia.url,
				mediaType: selectedMedia.type,
								filterCss: STORY_FILTERS[filterIdx]?.css || "none",
				filterIdx,

				drawingURL: drawingDataUrl,
								dualPhotoURL: dualPhotoUrl,
				dualLayout,
				dualPos,
								snapProp: snapProp || "",
				propPos,
				propSize,

				 			songYoutubeId: selectedSong?.youtubeId || "",

				 			songURL: selectedSong?.remoteUrl || selectedSong?.url || "",
 			songName: selectedSong?.name || "",
 			songArtist: selectedSong?.artist || "",
 			songArt: selectedSong?.art || "",
 			songStartSec,
 			songClipLen,
 			musicStyle,
 			musicColor: MUSIC_COLORS[musicColorIdx],
 			 			 			songLyrics: songLyrics,
 			lyricBaseOffset: (songLyrics[lockedLyricLineIdx ?? 0]?.time || 0) - songStartSec,




				showMusicBadge: musicStyle !== 0,

				caption: caption.trim(),
				fontIdx,
				textColor,
				textSize,
				textAlign,
				textBgMode,
				textSparkle,
				textEffectIdx,
				textAnim,
				hashtag: hashtagText.trim().replace(/^#/, ""),
				pollQuestion: pollQuestion.trim(),
				
				pollYes: [],
				pollNo: [],
								quiz: quizQuestion.trim() && quizOptions.filter((o) => o.trim()).length >= 2
					? {
						question: quizQuestion.trim(),
						options: quizOptions.map((o) => o.trim()).filter(Boolean),
						correctIndex: quizCorrectIdx,
						votes: {},
					}
					: null,

				questionPrompt: questionPrompt.trim(),
				countdownTitle: countdownTitle.trim(),
				countdownMs,
				gifURL: selectedGif || "",
				mentionUid: mentionedUser?.uid || "",
				mentionUsername: mentionedUser?.username || "",
				closeFriendsOnly,
				pos,
				createdAt: Date.now(),
				views: [],
				likes: [],
			});

			if (mentionedUser && mentionedUser.uid !== authUser.uid) {
				await updateDoc(doc(firestore, "users", mentionedUser.uid), {
					notifications: arrayUnion({
						id: `storymention_${authUser.uid}_${Date.now()}`,
						type: "comment",
						fromUid: authUser.uid,
						fromUsername: authUser.username,
						fromProfilePic: authUser.profilePicURL || "",
						postImage: selectedMedia.type === "image" ? selectedMedia.url : "",
						commentText: "mentioned you in their story 🏷️",
						createdAt: Date.now(),
					}),
				}).catch(() => {});
			}

			showToast("Success", closeFriendsOnly ? "Shared with Close Friends!" : "Story shared!", "success");
			setSelectedMedia(null);
			onClose();
		} catch (error) {
			showToast("Error", error.message, "error");
		} finally {
			setIsUploading(false);
		}
	};
	const currentFont = FONT_STYLES[fontIdx] || FONT_STYLES[0];
	const resolvedTextBg = textBgMode === 0 ? "transparent" : textBgMode === 1 ? (textColor === "#FFFFFF" ? "#EAB308" : "blackAlpha.800") : "whiteAlpha.300";
	const resolvedTextColor = textBgMode === 1 && textColor === "#FFFFFF" ? "#111111" : textColor;

	const sideTools = [
		{ id: "text", label: "Text", icon: <Text fontWeight='bold' fontSize='sm'>Aa</Text> },
		{ id: "stickers", label: "Stickers", icon: <BsEmojiSmile size={17} /> },
		{ id: "music", label: "Music", icon: <BsMusicNoteBeamed size={17} /> },
		{ id: "effects", label: "Effects", icon: <BsStars size={17} /> },
		{ id: "mention", label: "Mention", icon: <BsAt size={18} /> },
		{ id: "draw", label: "Draw", icon: <BsBrush size={16} /> },
				{ id: "dual", label: "Dual Pic", icon: <Text fontWeight='bold' fontSize='xs'>2📷</Text>, action: () => dualInputRef.current.click() },
						{ id: "props", label: "Props", icon: <Text fontSize='md'>🕶️</Text> },


		{ id: "save", label: "Save", icon: <BsDownload size={16} />, action: handleSaveImage },
	];

	return (
		<Modal isOpen={isOpen} onClose={onClose} isCentered size={"md"}>
			<ModalOverlay bg={"blackAlpha.900"} />
			<ModalContent bg={"#000"} color={"white"} border={"1px solid"} borderColor={"whiteAlpha.200"} borderRadius={"2xl"} overflow={"auto"} maxH={"95vh"}>
				<input type='file' accept='audio/*' hidden ref={songInputRef} onChange={handleSelectSongFile} />
								<input type='file' accept='image/*' hidden ref={dualInputRef} onChange={handleSelectDualPhoto} />

				<ModalBody p={0} display={"flex"} flexDirection={"column"}>
					<Box
						ref={boxRef}
						onMouseMove={onDrag}
						onMouseUp={() => setDragKey(null)}
						onMouseLeave={() => setDragKey(null)}
						onTouchMove={onDrag}
						onTouchEnd={() => setDragKey(null)}
						position={"relative"}
						bg={"#0d0d0d"}
						h={{ base: "60vh", md: "430px" }}
						display={"flex"}
						alignItems={"center"}
						justifyContent={"center"}
						overflow={"hidden"}
						userSelect={"none"}
					>
						{mode === "none" ? (
							<IconButton icon={<BsChevronLeft size={18} />} position={"absolute"} top={3} left={3} zIndex={15} size={"sm"} borderRadius={"full"} bg={"blackAlpha.600"} color={"white"} onClick={onClose} aria-label='Back' />
						) : (
							<Flex position={"absolute"} top={3} left={3} right={3} zIndex={15} justify={"space-between"} align={"center"}>
								<Button size={"xs"} variant='ghost' color='white' fontSize='sm' onClick={() => setMode("none")}>Cancel</Button>
								<Button size={"xs"} variant='ghost' color='white' fontWeight='bold' fontSize='sm' onClick={() => setMode("none")}>Done</Button>
							</Flex>
						)}

						{mode === "none" && (
							<VStack position={"absolute"} right={3} top={4} zIndex={14} spacing={2.5} align={"end"}>
								{sideTools.map((t) => (
									<Flex key={t.id} align={"center"} gap={2} cursor={"pointer"} onClick={() => (t.action ? t.action() : setMode(t.id))}>
										<Text fontSize={"12px"} fontWeight={"600"} textShadow={"0 1px 4px rgba(0,0,0,0.9)"}>{t.label}</Text>
										<Flex w={"34px"} h={"34px"} borderRadius={"full"} bg={"blackAlpha.700"} border={"1px solid"} borderColor={"whiteAlpha.300"} align={"center"} justify={"center"}>{t.icon}</Flex>
									</Flex>
								))}
							</VStack>
						)}

						{mode === "text" && (
							<Flex position={"absolute"} left={3} top={"22%"} h={"160px"} zIndex={15} align={"center"}>
								<Slider orientation='vertical' min={14} max={36} value={textSize} onChange={(v) => setTextSize(v)}>
									<SliderTrack bg='whiteAlpha.400'><SliderFilledTrack bg='white' /></SliderTrack>
									<SliderThumb boxSize={4} />
								</Slider>
							</Flex>
						)}

						<StoryMediaRenderer media={selectedMedia} effectObj={STORY_FILTERS[filterIdx]} maxH={"430px"} />
												{dualPhotoUrl && dualLayout === "split" && (
							<Box position={"absolute"} bottom={0} left={0} right={0} h={"50%"} borderTop={"2px solid white"} zIndex={4} overflow={"hidden"}>
								<Image src={dualPhotoUrl} w={"100%"} h={"100%"} objectFit={"cover"} pointerEvents={"none"} />
								<Flex position={"absolute"} top={2} right={2} gap={1}>
									<Button size={"xs"} bg={"blackAlpha.800"} color={"white"} onClick={() => setDualLayout("pip")}>PiP</Button>
									<Button size={"xs"} colorScheme='red' onClick={() => setDualPhotoUrl("")}>×</Button>
								</Flex>
							</Box>
						)}

						{dualPhotoUrl && dualLayout === "pip" && (
							<Box
								position={"absolute"}
								left={`${dualPos.x}%`}
								top={`${dualPos.y}%`}
								transform={"translate(-50%, -50%)"}
								w={"110px"}
								h={"145px"}
								borderRadius={"xl"}
								border={"3px solid white"}
								boxShadow={"0 6px 20px rgba(0,0,0,0.85)"}
								overflow={"hidden"}
								cursor={"grab"}
								zIndex={9}
								onMouseDown={() => setDragKey("dual")}
								onTouchStart={() => setDragKey("dual")}
							>
								<Image src={dualPhotoUrl} w={"100%"} h={"100%"} objectFit={"cover"} pointerEvents={"none"} />
								<Flex position={"absolute"} top={1} right={1} gap={1}>
									<Box bg={"blackAlpha.800"} color={"white"} px={1.5} borderRadius={"md"} fontSize={"9px"} fontWeight={"bold"} cursor={"pointer"} onClick={(e) => { e.stopPropagation(); setDualLayout("split"); }}>
										Split
									</Box>
									<Box bg={"red.500"} color={"white"} w={"16px"} h={"16px"} borderRadius={"full"} fontSize={"10px"} fontWeight={"bold"} display={"flex"} alignItems={"center"} justifyContent={"center"} cursor={"pointer"} onClick={(e) => { e.stopPropagation(); setDualPhotoUrl(""); }}>
										×
									</Box>
								</Flex>
							</Box>
						)}



						<canvas
							ref={drawCanvasRef}
							width={360}
							height={470}
							onMouseDown={startDraw}
							onMouseMove={moveDraw}
							onMouseUp={endDraw}
							onTouchStart={startDraw}
							onTouchMove={moveDraw}
							onTouchEnd={endDraw}
							style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: mode === "draw" ? "auto" : "none", zIndex: 8 }}
						/>

							{selectedSong && (
							<audio
								ref={previewAudioRef}
								src={selectedSong.url}
								autoPlay
								onLoadedMetadata={(e) => {
									const dur = Math.floor(e.target.duration || 30);
									setSongDuration(dur > 10 ? dur : 30);
									e.target.currentTime = songStartSec;
									e.target.play().catch(() => {});
								}}
								
							/>
						)}
												{selectedSong?.youtubeId && (
							<iframe
								key={`${selectedSong.youtubeId}_${songStartSec}`}
								src={`${["https://www", "youtube", "com/embed/"].join(".")}${selectedSong.youtubeId}?autoplay=1&start=${Math.floor(songStartSec)}&controls=0`}
								title='Story Song Preview'
								allow='autoplay'
								style={{ width: 0, height: 0, border: "none", position: "absolute" }}
							/>
						)}

						{selectedSong && musicStyle !== 0 && (
							<Box position={"absolute"} left={`${pos.music.x}%`} top={`${pos.music.y}%`} transform={"translate(-50%, -50%)"} cursor={"grab"} zIndex={10} color={MUSIC_COLORS[musicColorIdx]} onMouseDown={() => setDragKey("music")} onTouchStart={() => setDragKey("music")}>
								{musicStyle === 1 && (
									<Text fontSize={"lg"} fontWeight={"900"} textAlign={"center"} textShadow={"0 2px 10px rgba(0,0,0,0.9)"} px={4}>
										{songLyrics.length > 0
											? songLyrics[liveLyricIdx]?.text
											: selectedSong.name}
									</Text>
								)}
								{musicStyle === 2 && (
									<Box bg={"blackAlpha.750"} px={3.5} py={2.5} borderRadius={"lg"} textAlign={"left"} maxW={"240px"}>
										{songLyrics.length > 0 ? (
											songLyrics.slice(liveLyricIdx, liveLyricIdx + 3).map((line, i) => (
												<Text key={i} fontSize={i === 0 ? "sm" : "xs"} fontWeight={i === 0 ? "900" : "600"} opacity={i === 0 ? 1 : 0.65} lineHeight={"1.3"}>
													{line.text}
												</Text>
											))
										) : (
											<>
												<Text fontSize={"md"} fontWeight={"900"} lineHeight={"1.2"}>{selectedSong.name}</Text>
												<Text fontSize={"xs"} opacity={0.85} mt={0.5}>♪ {selectedSong.artist}</Text>
											</>
										)}
									</Box>
								)}
								{musicStyle === 3 && (
									<VStack spacing={0.5} fontFamily={"'Courier New', monospace"} textAlign={"center"} maxW={"240px"}>
										<Text fontSize={"sm"} fontWeight={"800"} bg={"blackAlpha.800"} px={2.5} py={0.5} borderRadius={"sm"}>
											{songLyrics.length > 0 ? songLyrics[liveLyricIdx]?.text : selectedSong.name}
										</Text>
										<Text fontSize={"xs"} bg={"blackAlpha.800"} px={2} opacity={0.85}>
											{songLyrics.length > 1 ? (songLyrics[liveLyricIdx + 1]?.text || "") : selectedSong.artist}
										</Text>
									</VStack>
								)}

								{musicStyle === 4 && (
									<Badge bg={"white"} color={"black"} px={3} py={1} borderRadius={"md"} fontSize={"xs"} fontWeight={"800"}>
										{selectedSong.name}
									</Badge>
								)}
								{musicStyle === 5 && (
									<Flex bg={"blackAlpha.800"} border={"1px solid"} borderColor={"whiteAlpha.300"} p={2} borderRadius={"xl"} align={"center"} gap={2.5} maxW={"200px"}>
										{selectedSong.art ? <Image src={selectedSong.art} boxSize={"36px"} borderRadius={"md"} /> : <BsMusicNoteBeamed size={22} color='#38BDF8' />}
										<Box overflow={"hidden"}>
											<Text fontSize={"xs"} fontWeight={"bold"} noOfLines={1}>{selectedSong.name}</Text>
											<Text fontSize={"10px"} color={"gray.300"} noOfLines={1}>{selectedSong.artist}</Text>
										</Box>
									</Flex>
								)}
							</Box>
						)}

												{selectedGif && (
							<Box position={"absolute"} left={`${pos.sticker.x}%`} top={`${pos.sticker.y}%`} transform={"translate(-50%, -50%)"} cursor={"grab"} zIndex={10} onMouseDown={() => setDragKey("sticker")} onTouchStart={() => setDragKey("sticker")}>
								<Image src={selectedGif} w={"75px"} h={"75px"} objectFit={"contain"} pointerEvents={"none"} />
								<Box position={"absolute"} top={"-6px"} right={"-6px"} bg={"red.500"} color={"white"} borderRadius={"full"} w={"18px"} h={"18px"} fontSize={"11px"} fontWeight={"bold"} display={"flex"} alignItems={"center"} justifyContent={"center"} cursor={"pointer"} onClick={(e) => { e.stopPropagation(); setSelectedGif(null); }}>
									×
								</Box>
							</Box>
						)}

						{mentionedUser && (
							<Box position={"absolute"} left={`${pos.mention.x}%`} top={`${pos.mention.y}%`} transform={"translate(-50%, -50%)"} cursor={"grab"} zIndex={10} onMouseDown={() => setDragKey("mention")} onTouchStart={() => setDragKey("mention")}>
								<Badge colorScheme='pink' px={2.5} py={1} borderRadius={"full"} fontSize={"xs"}>@{mentionedUser.username}</Badge>
								<Box position={"absolute"} top={"-6px"} right={"-6px"} bg={"red.500"} color={"white"} borderRadius={"full"} w={"16px"} h={"16px"} fontSize={"10px"} fontWeight={"bold"} display={"flex"} alignItems={"center"} justifyContent={"center"} cursor={"pointer"} onClick={(e) => { e.stopPropagation(); setMentionedUser(null); }}>
									×
								</Box>
							</Box>
						)}

						{hashtagText && (
							<Box position={"absolute"} left={`${pos.hashtag.x}%`} top={`${pos.hashtag.y}%`} transform={"translate(-50%, -50%)"} cursor={"grab"} zIndex={10} onMouseDown={() => setDragKey("hashtag")} onTouchStart={() => setDragKey("hashtag")}>
								<Badge colorScheme='purple' px={2.5} py={1} borderRadius={"md"} fontSize={"xs"}>#{hashtagText.replace(/^#/, "")}</Badge>
								<Box position={"absolute"} top={"-6px"} right={"-6px"} bg={"red.500"} color={"white"} borderRadius={"full"} w={"16px"} h={"16px"} fontSize={"10px"} fontWeight={"bold"} display={"flex"} alignItems={"center"} justifyContent={"center"} cursor={"pointer"} onClick={(e) => { e.stopPropagation(); setHashtagText(""); }}>
									×
								</Box>
							</Box>
						)}

						{(countdownTitle || countdownTarget) && (
							<Box position={"absolute"} left={`${pos.countdown.x}%`} top={`${pos.countdown.y}%`} transform={"translate(-50%, -50%)"} bgGradient='linear(to-r, purple.600, pink.500)' color={"white"} px={3} py={2} borderRadius={"xl"} boxShadow={"lg"} textAlign={"center"} cursor={"grab"} zIndex={10} onMouseDown={() => setDragKey("countdown")} onTouchStart={() => setDragKey("countdown")}>
								<Text fontSize={"10px"} fontWeight={"bold"} textTransform={"uppercase"}>{countdownTitle || "COUNTDOWN"}</Text>
								<Text fontSize={"xs"} fontWeight={"900"} fontFamily={"monospace"}>{countdownTarget ? formatCountdown(new Date(countdownTarget).getTime()) : "Select Date"}</Text>
								<Box position={"absolute"} top={"-6px"} right={"-6px"} bg={"red.500"} color={"white"} borderRadius={"full"} w={"18px"} h={"18px"} fontSize={"11px"} fontWeight={"bold"} display={"flex"} alignItems={"center"} justifyContent={"center"} cursor={"pointer"} onClick={(e) => { e.stopPropagation(); setCountdownTitle(""); setCountdownTarget(""); }}>
									×
								</Box>
							</Box>
						)}

						{pollQuestion && (
							<Box position={"absolute"} left={`${pos.poll.x}%`} top={`${pos.poll.y}%`} transform={"translate(-50%, -50%)"} bg={"white"} color={"black"} px={3} py={2} borderRadius={"lg"} boxShadow={"lg"} w={"190px"} textAlign={"center"} cursor={"grab"} zIndex={10} onMouseDown={() => setDragKey("poll")} onTouchStart={() => setDragKey("poll")}>
								<Text fontSize={"xs"} fontWeight={"bold"} mb={1}>{pollQuestion}</Text>
								<Flex gap={1}><Button size={"xs"} flex={1} colorScheme='green'>YES</Button><Button size={"xs"} flex={1} colorScheme='red'>NO</Button></Flex>
								<Box position={"absolute"} top={"-6px"} right={"-6px"} bg={"red.500"} color={"white"} borderRadius={"full"} w={"18px"} h={"18px"} fontSize={"11px"} fontWeight={"bold"} display={"flex"} alignItems={"center"} justifyContent={"center"} cursor={"pointer"} onClick={(e) => { e.stopPropagation(); setPollQuestion(""); }}>
									×
								</Box>
							</Box>
						)}
						{quizQuestion && (
    <Box position={"absolute"} left={`${(pos.quiz || { x: 50, y: 60 }).x}%`} top={`${(pos.quiz || { x: 50, y: 60 }).y}%`} transform={"translate(-50%, -50%)"} bg={"white"} color={"black"} borderRadius={"xl"} boxShadow={"xl"} w={"205px"} overflow={"hidden"} cursor={"grab"} zIndex={10} onMouseDown={() => setDragKey("quiz")} onTouchStart={() => setDragKey("quiz")}>
        <Box bg={"purple.600"} color={"white"} px={2} py={1.5} textAlign={"center"} fontSize={"xs"} fontWeight={"bold"}>{quizQuestion}</Box>
        <VStack p={2} spacing={1} align={"stretch"}>
            {quizOptions.map((opt, idx) => opt.trim() && (
                <Box key={idx} px={2} py={1} borderRadius={"md"} bg={quizCorrectIdx === idx ? "green.100" : "gray.100"} fontSize={"11px"} fontWeight={"600"}>
                    {opt} {quizCorrectIdx === idx && "✅"}
                </Box>
            ))}
        </VStack>
        <Box position={"absolute"} top={"2px"} right={"4px"} bg={"red.500"} color={"white"} borderRadius={"full"} w={"16px"} h={"16px"} fontSize={"10px"} display={"flex"} alignItems={"center"} justifyContent={"center"} cursor={"pointer"} onClick={(e) => { e.stopPropagation(); setQuizQuestion(""); setQuizOptions(["", "", ""]); }}>×</Box>
    </Box>
)}


						{questionPrompt && (
							<Box position={"absolute"} left={`${pos.question.x}%`} top={`${pos.question.y}%`} transform={"translate(-50%, -50%)"} bg={"white"} color={"black"} px={3} py={2} borderRadius={"lg"} boxShadow={"lg"} w={"200px"} textAlign={"center"} cursor={"grab"} zIndex={10} onMouseDown={() => setDragKey("question")} onTouchStart={() => setDragKey("question")}>
								<Text fontSize={"xs"} fontWeight={"bold"} mb={1}>{questionPrompt}</Text>
								<Text fontSize={"10px"} color={"gray.500"} bg={"gray.100"} p={1} borderRadius={"md"}>Type something...</Text>
								<Box position={"absolute"} top={"-6px"} right={"-6px"} bg={"red.500"} color={"white"} borderRadius={"full"} w={"18px"} h={"18px"} fontSize={"11px"} fontWeight={"bold"} display={"flex"} alignItems={"center"} justifyContent={"center"} cursor={"pointer"} onClick={(e) => { e.stopPropagation(); setQuestionPrompt(""); }}>
									×
								</Box>
							</Box>
						)}

												{caption && (
							<>
								<style>{`
									@keyframes txtPop { 0%, 100% { transform: translate(-50%, -50%) scale(1); } 50% { transform: translate(-50%, -50%) scale(1.18); } }
									@keyframes txtJump { 0%, 100% { transform: translate(-50%, -50%) translateY(0px); } 50% { transform: translate(-50%, -50%) translateY(-14px); } }
									@keyframes txtPulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.45; } }
									@keyframes txtType { 0% { clip-path: inset(0 100% 0 0); } 50%, 100% { clip-path: inset(0 0 0 0); } }
								`}</style>
								<Text
									position={"absolute"}
									left={`${pos.text.x}%`}
									top={`${pos.text.y}%`}
									transform={"translate(-50%, -50%)"}
									textAlign={textAlign}
									fontSize={`${textSize}px`}
									color={resolvedTextColor}
									bg={resolvedTextBg}
									px={textBgMode > 0 ? 3 : 0}
									py={textBgMode > 0 ? 1 : 0}
									borderRadius={"md"}
									cursor={"grab"}
									zIndex={10}
									onMouseDown={() => setDragKey("text")}
									onTouchStart={() => setDragKey("text")}
									{...currentFont}
									{...(TEXT_EFFECTS[textEffectIdx]?.extra || {})}
									textShadow={TEXT_EFFECTS[textEffectIdx]?.shadow || "none"}
									style={{
										animation:
											textAnim === "pop" ? "txtPop 1.1s ease-in-out infinite"
											: textAnim === "jump" ? "txtJump 0.9s ease-in-out infinite"
											: textAnim === "pulse" ? "txtPulse 1.2s ease-in-out infinite"
											: textAnim === "typewriter" ? "txtType 2.5s steps(20, end) infinite"
											: "none",
									}}
								>
									{caption}
								</Text>
							</>
						)}

					</Box>
										{mode === "text" && (
						<Box bg={"#18181B"} p={3} borderTop={"1px solid"} borderColor={"whiteAlpha.200"}>
							<Input size={"sm"} placeholder='Type your story text...' value={caption} onChange={(e) => setCaption(e.target.value)} bg={"blackAlpha.600"} border={"none"} mb={2.5} textAlign={textAlign} />

							{/* 4 Real Instagram Bottom Icons: 1. Aa (Fonts), 2. 🎨 (Colors), 3. AAA (Animations), 4. A✨ (Effects) */}
							<Flex justify={"center"} gap={3} mb={2.5}>
								<Button size={"xs"} borderRadius={"full"} bg={textTab === "font" ? "white" : "whiteAlpha.200"} color={textTab === "font" ? "black" : "white"} fontWeight={"900"} onClick={() => setTextTab("font")}>
									Aa
								</Button>
								<IconButton
									icon={<Box w={"16px"} h={"16px"} borderRadius={"full"} bgGradient='conic(red, yellow, green, cyan, blue, magenta, red)' border='1.5px solid white' />}
									size={"xs"}
									borderRadius={"full"}
									bg={textTab === "color" ? "white" : "whiteAlpha.200"}
									onClick={() => setTextTab("color")}
									aria-label='Color Palette'
								/>
								<Button size={"xs"} borderRadius={"full"} bg={textTab === "anim" ? "white" : "whiteAlpha.200"} color={textTab === "anim" ? "black" : "white"} fontWeight={"900"} letterSpacing={"-1px"} onClick={() => setTextTab("anim")}>
									AAA
								</Button>
								<Button size={"xs"} borderRadius={"full"} bg={textTab === "effect" ? "white" : "whiteAlpha.200"} color={textTab === "effect" ? "black" : "white"} fontWeight={"900"} onClick={() => setTextTab("effect")}>
									A✨
								</Button>
								<Button size={"xs"} borderRadius={"full"} colorScheme={textBgMode > 0 ? "yellow" : "gray"} onClick={() => setTextBgMode((textBgMode + 1) % 3)}>
									A+
								</Button>
								<IconButton icon={textAlign === "left" ? <BsTextLeft /> : textAlign === "right" ? <BsTextRight /> : <BsTextCenter />} size={"xs"} borderRadius={"full"} onClick={() => setTextAlign(textAlign === "center" ? "left" : textAlign === "left" ? "right" : "center")} aria-label='Align' />
							</Flex>

							{textTab === "font" && (
								<Flex gap={1.5} overflowX={"auto"} py={1}>
									{FONT_STYLES.map((f, i) => (
										<Button key={f.name} size={"xs"} borderRadius={"full"} minW={"fit-content"} bg={fontIdx === i ? "white" : "whiteAlpha.200"} color={fontIdx === i ? "black" : "white"} fontFamily={f.fontFamily} onClick={() => setFontIdx(i)}>
											{f.name}
										</Button>
									))}
								</Flex>
							)}

							{textTab === "color" && (
								<Flex gap={1.5} overflowX={"auto"} py={1}>
									{TEXT_COLORS.map((c) => (
										<Box key={c} minW={"22px"} h={"22px"} borderRadius={"full"} bg={c} cursor={"pointer"} border={textColor === c ? "2.5px solid white" : "1px solid gray"} onClick={() => setTextColor(c)} />
									))}
								</Flex>
							)}

							{textTab === "anim" && (
								<Flex gap={2} overflowX={"auto"} py={1}>
									{TEXT_ANIMS.map((an) => (
										<Button key={an.id} size={"xs"} borderRadius={"full"} minW={"fit-content"} colorScheme={textAnim === an.id ? "pink" : "gray"} onClick={() => setTextAnim(an.id)}>
											{an.name}
										</Button>
									))}
								</Flex>
							)}

							{textTab === "effect" && (
								<Flex gap={2} overflowX={"auto"} py={1}>
									{TEXT_EFFECTS.map((ef, idx) => (
										<Button key={ef.name} size={"xs"} borderRadius={"full"} minW={"fit-content"} colorScheme={textEffectIdx === idx ? "cyan" : "gray"} onClick={() => setTextEffectIdx(idx)}>
											{ef.name}
										</Button>
									))}
								</Flex>
							)}
						</Box>
					)}

												{snapProp && (
							<Box
								position={"absolute"}
								left={`${propPos.x}%`}
								top={`${propPos.y}%`}
								transform={"translate(-50%, -50%)"}
								fontSize={`${propSize}px`}
								lineHeight={"1"}
								cursor={"grab"}
								zIndex={11}
								userSelect={"none"}
								onMouseDown={() => setDragKey("prop")}
								onTouchStart={() => setDragKey("prop")}
							>
								{snapProp}
								<Box
									position={"absolute"}
									top={"-6px"}
									right={"-6px"}
									bg={"red.500"}
									color={"white"}
									borderRadius={"full"}
									w={"18px"}
									h={"18px"}
									fontSize={"11px"}
									fontWeight={"bold"}
									display={"flex"}
									alignItems={"center"}
									justifyContent={"center"}
									cursor={"pointer"}
									onClick={(e) => {
										e.stopPropagation();
										setSnapProp(null);
									}}
								>
									×
								</Box>
							</Box>
						)}
																			{mode === "music" && (
						<Box bg={"#121212"} p={3} borderTop={"1px solid"} borderColor={"whiteAlpha.200"}>
							{!selectedSong ? (
								<>
									<Flex gap={2} mb={2}>
										<Input size={"sm"} borderRadius={"full"} placeholder='Search music...' value={songQuery} onChange={(e) => setSongQuery(e.target.value)} onKeyDown={(e) => e.key === "Enter" && handleSearchSongs()} bg={"whiteAlpha.100"} border={"none"} />
										<Button size={"sm"} borderRadius={"full"} colorScheme='blue' onClick={handleSearchSongs} isLoading={isSearchingSong}>Search</Button>
										<Button size={"sm"} borderRadius={"full"} variant='outline' colorScheme='blue' onClick={() => songInputRef.current.click()}>Device</Button>
									</Flex>
									{songResults.length > 0 && (
										<VStack align={"stretch"} spacing={1.5} maxH={"160px"} overflowY={"auto"}>
											{songResults.map((t) => (
												<Flex
													key={t.trackId}
													p={2}
													borderRadius={"lg"}
													bg={"whiteAlpha.100"}
													_hover={{ bg: "whiteAlpha.200" }}
													cursor={"pointer"}
													align={"center"}
													gap={2.5}
													onClick={async () => {
														setSongStartSec(0);
														setLockedLyricLineIdx(null);
														fetchSongLyrics(t.trackName, t.artistName);
														setSongResults([]);

														let ytVideoId = "";
														try {
															const ytHost = ["https://www", "googleapis", "com/youtube/v3/search"].join(".");
															const ytRes = await fetch(`${ytHost}?part=snippet&type=video&maxResults=1&q=${encodeURIComponent(t.trackName + " " + t.artistName + " official audio")}&key=${YT_API_KEY}`);
															const ytData = await ytRes.json();
															ytVideoId = ytData.items?.[0]?.id?.videoId || "";
														} catch (e) {}

														setSelectedSong({
															youtubeId: ytVideoId,
															url: ytVideoId ? "" : t.previewUrl,
															remoteUrl: ytVideoId ? "" : t.previewUrl,
															name: t.trackName,
															artist: t.artistName,
															art: t.artworkUrl60,
														});
													}}

												>
													<Image src={t.artworkUrl60} boxSize={"32px"} borderRadius={"md"} />
													<Box overflow={"hidden"} flex={1}>
														<Text fontSize={"xs"} fontWeight={"bold"} noOfLines={1}>{t.trackName}</Text>
														<Text fontSize={"10px"} color={"gray.400"} noOfLines={1}>{t.artistName}</Text>
													</Box>
												</Flex>
											))}
										</VStack>
									)}
								</>
							) : (
								<Box>
									<Flex justify={"space-between"} align={"center"} mb={2}>
										<Flex align={"center"} gap={2} overflow={"hidden"}>
											{selectedSong.art && <Image src={selectedSong.art} boxSize={"28px"} borderRadius={"md"} />}
											<Box overflow={"hidden"}>
												<Text fontSize={"xs"} fontWeight={"bold"} noOfLines={1}>{selectedSong.name}</Text>
												<Text fontSize={"10px"} color={"gray.400"} noOfLines={1}>{selectedSong.artist}</Text>
											</Box>
										</Flex>
										<Flex gap={1.5} align={"center"}>
											<IconButton
												icon={<Box w={"16px"} h={"16px"} borderRadius={"full"} bgGradient='conic(red, yellow, green, cyan, blue, magenta, red)' border='1.5px solid white' />}
												size={"xs"}
												borderRadius={"full"}
												bg={"whiteAlpha.200"}
												onClick={() => setMusicColorIdx((musicColorIdx + 1) % MUSIC_COLORS.length)}
												aria-label='Text Color'
											/>
											<Button size={"xs"} borderRadius={"full"} variant='ghost' colorScheme='pink' onClick={() => setSelectedSong(null)}>Change</Button>
										</Flex>
									</Flex>

									<Flex justify={"center"} gap={2} mb={2.5}>
										{[
											{ id: 0, label: "🚫" },
											{ id: 1, label: "AA" },
											{ id: 2, label: "AI" },
											{ id: 3, label: "Aa" },
											{ id: 4, label: "A" },
											{ id: 5, label: "Card" },
										].map((st) => (
											<Button key={st.id} size={"xs"} borderRadius={"full"} bg={musicStyle === st.id ? "white" : "whiteAlpha.200"} color={musicStyle === st.id ? "black" : "white"} fontWeight={"800"} onClick={() => setMusicStyle(st.id)}>
												{st.label}
											</Button>
										))}
									</Flex>

									<Flex align={"center"} gap={2.5} bg={"black"} px={3} py={2.5} borderRadius={"2xl"} border={"1px solid"} borderColor={"whiteAlpha.200"}>
										<Button
											size={"xs"}
											borderRadius={"full"}
											w={"34px"}
											h={"34px"}
											p={0}
											bg={"whiteAlpha.200"}
											border={"1.5px solid white"}
											color={"white"}
											fontSize={"11px"}
											fontWeight={"bold"}
											onClick={() => setSongClipLen((prev) => (prev === 15 ? 30 : prev === 30 ? 5 : prev === 5 ? 10 : 15))}
										>
											{songClipLen}
										</Button>

																				<Box
											flex={1}
											position={"relative"}
											h={"38px"}
											display={"flex"}
											alignItems={"center"}
											cursor={"ew-resize"}
											onClick={(e) => {
												const r = e.currentTarget.getBoundingClientRect();
												const val = Math.min(180, Math.max(0, Math.round(((e.clientX - r.left) / r.width) * 180)));
												setSongStartSec(val);
												setCurrentPlaybackSec(val);
												setLockedLyricLineIdx(null);
												const a = previewAudioRef.current;
												if (a && selectedSong.url) { a.currentTime = val; a.play().catch(() => {}); }
											}}
											onMouseMove={(e) => {
												if (e.buttons !== 1) return;
												const r = e.currentTarget.getBoundingClientRect();
												const val = Math.min(180, Math.max(0, Math.round(((e.clientX - r.left) / r.width) * 180)));
												setSongStartSec(val);
												setCurrentPlaybackSec(val);
												setLockedLyricLineIdx(null);
											}}
											onTouchMove={(e) => {
												const r = e.currentTarget.getBoundingClientRect();
												const val = Math.min(180, Math.max(0, Math.round(((e.touches[0].clientX - r.left) / r.width) * 180)));
												setSongStartSec(val);
												setCurrentPlaybackSec(val);
												setLockedLyricLineIdx(null);
											}}
											onMouseUp={() => {
												const a = previewAudioRef.current;
												if (a && selectedSong.url) { a.currentTime = songStartSec; a.play().catch(() => {}); }
											}}
										>
											<Flex gap={"3px"} w={"100%"} h={"28px"} align={"center"} justify={"space-between"} pointerEvents={"none"}>
												{WAVE_BARS.map((h, idx) => {
													const startIdx = Math.floor((songStartSec / 180) * 18);
													const active = idx >= startIdx && idx <= startIdx + 5;
													return (
														<Box
															key={idx}
															w={"4px"}
															h={`${h}px`}
															borderRadius={"full"}
															bgGradient={active ? "linear(to-t, orange.400, pink.500)" : "none"}
															bg={active ? undefined : "whiteAlpha.400"}
														/>
													);
												})}
											</Flex>

											<Box
												position={"absolute"}
												left={`${(songStartSec / 180) * 74}%`}
												w={"62px"}
												h={"36px"}
												borderRadius={"lg"}
												border={"2.5px solid white"}
												bgGradient='linear(to-r, rgba(251,146,60,0.3), rgba(236,72,153,0.3))'
												boxShadow={"0 0 12px rgba(255,255,255,0.5)"}
												pointerEvents={"none"}
											/>
										</Box>


										<Text fontSize={"11px"} fontWeight={"bold"} color={"white"} minW={"28px"} textAlign={"right"}>
											{songStartSec}s
										</Text>
									</Flex>
																											{songLyrics.length > 0 && (
										<Box mt={2} p={2} bg={"whiteAlpha.100"} borderRadius={"lg"}>
																						<Flex justify={"space-between"} align={"center"} mb={1.5}>
												<Text fontSize={"10px"} color={"blue.300"} fontWeight={"bold"}>
													👆 Tap the line currently playing to sync:
												</Text>
												<Flex gap={1}>
													<Button size={"xs"} onClick={() => setSongStartSec((s) => Math.max(0, s - 1))}>-1s</Button>
													<Button size={"xs"} onClick={() => setSongStartSec((s) => s + 1)}>+1s</Button>
													<Button size={"xs"} onClick={() => setLockedLyricLineIdx((prev) => Math.max(0, (prev ?? liveLyricIdx) - 1))}>◀</Button>
													<Button size={"xs"} onClick={() => setLockedLyricLineIdx((prev) => Math.min(songLyrics.length - 1, (prev ?? liveLyricIdx) + 1))}>▶</Button>
												</Flex>
											</Flex>

											<VStack align={"stretch"} spacing={1} maxH={"78px"} overflowY={"auto"}>
												{songLyrics.map((line, idx) => {
													const isCurrentLine = idx === liveLyricIdx;
													return (
														<Text
															key={idx}
															fontSize={"11px"}
															px={2}
															py={1}
															borderRadius={"md"}
															cursor={"pointer"}
															bg={isCurrentLine ? "pink.600" : "blackAlpha.500"}
															color={isCurrentLine ? "white" : "gray.300"}
															fontWeight={isCurrentLine ? "bold" : "normal"}
																														onClick={() => {
																const exactSec = Math.floor(line.time || 0);
																setSongStartSec(exactSec);
																setLockedLyricLineIdx(idx);
																setCurrentPlaybackSec(exactSec);
															}}

														>
															{line.text}
														</Text>
													);
												})}
											</VStack>
										</Box>
									)}


								</Box>
							)}
						</Box>
					)}

							

					{mode === "effects" && (
						<Flex bg={"#18181B"} p={3} gap={2} overflowX={"auto"} borderTop={"1px solid"} borderColor={"whiteAlpha.200"}>
							{STORY_FILTERS.map((flt, i) => (
								<Button key={flt.name} size={"xs"} borderRadius={"full"} minW={"fit-content"} colorScheme={filterIdx === i ? "pink" : "gray"} onClick={() => setFilterIdx(i)}>{flt.name}</Button>
							))}
						</Flex>
					)}
										{mode === "props" && (
						<Box bg={"#18181B"} p={3} borderTop={"1px solid"} borderColor={"whiteAlpha.200"}>
							<Flex gap={2} overflowX={"auto"} pb={2}>
								{SNAP_PROPS.map((p) => (
									<Button
										key={p.id}
										size={"sm"}
										borderRadius={"full"}
										minW={"fit-content"}
										colorScheme={snapProp === p.icon ? "pink" : "gray"}
										onClick={() => setSnapProp(p.icon)}
									>
										{p.icon} {p.label}
									</Button>
								))}
							</Flex>
							{snapProp && (
								<Flex align={"center"} gap={3} mt={1}>
									<Text fontSize={"xs"} color={"gray.300"}>Size:</Text>
									<Slider min={32} max={130} value={propSize} onChange={(v) => setPropSize(v)} flex={1}>
										<SliderTrack bg='whiteAlpha.300'><SliderFilledTrack bg='pink.400' /></SliderTrack>
										<SliderThumb boxSize={3.5} />
									</Slider>
									<Button size={"xs"} colorScheme='red' variant='ghost' onClick={() => setSnapProp(null)}>Remove</Button>
								</Flex>
							)}
						</Box>
					)}


					{mode === "stickers" && (
						<Box bg={"#18181B"} p={3} borderTop={"1px solid"} borderColor={"whiteAlpha.200"}>
							<Flex gap={1} overflowX={"auto"} mb={2}>
							{["gif", "poll", "quiz", "questions", "hashtag", "countdown"].map((tab) => (

									<Button key={tab} size={"xs"} borderRadius={"full"} textTransform={"capitalize"} colorScheme={stickerTab === tab ? "blue" : "gray"} onClick={() => { setStickerTab(tab); if (tab === "gif" && liveStickers.length === 0) searchRealStickers("simple"); }}>
										{tab}
									</Button>
								))}
							</Flex>
							{stickerTab === "gif" && (
								<>
									<Flex gap={2} mb={2}>
										<Input size={"xs"} placeholder='Search stickers (simple, lizmosley, love...)' value={gifQuery} onChange={(e) => setGifQuery(e.target.value)} onKeyDown={(e) => e.key === "Enter" && searchRealStickers()} bg={"blackAlpha.600"} border={"none"} />
										<Button size={"xs"} colorScheme='blue' onClick={() => searchRealStickers()} isLoading={isStickerLoading}>Search</Button>
										{selectedGif && <Button size={"xs"} colorScheme='red' variant='ghost' onClick={() => setSelectedGif(null)}>Remove</Button>}

									</Flex>
									<Grid templateColumns={"repeat(4, 1fr)"} gap={2} maxH={"105px"} overflowY={"auto"}>
										{liveStickers.map((url, idx) => (
											<Flex key={idx} p={1} bg={"blackAlpha.600"} borderRadius={"md"} justify={"center"} align={"center"} cursor={"pointer"} onClick={() => { setSelectedGif(url); setMode("none"); }}>
												<Image src={url} h={"44px"} objectFit={"contain"} />
											</Flex>
										))}
									</Grid>
								</>
							)}
							{stickerTab === "poll" && <Input size={"xs"} placeholder='Ask YES/NO poll...' value={pollQuestion} onChange={(e) => setPollQuestion(e.target.value)} bg={"blackAlpha.600"} border={"none"} />}
							{stickerTab === "quiz" && (
    <VStack spacing={1.5} align={"stretch"}>
        <Input size={"xs"} placeholder='Quiz question...' value={quizQuestion} onChange={(e) => setQuizQuestion(e.target.value)} bg={"blackAlpha.600"} border={"none"} />
        {quizOptions.map((opt, idx) => (
            <Flex key={idx} gap={1.5}>
                <Button size={"xs"} colorScheme={quizCorrectIdx === idx ? "green" : "gray"} onClick={() => setQuizCorrectIdx(idx)}>
                    {quizCorrectIdx === idx ? "✓" : idx + 1}
                </Button>
                <Input size={"xs"} placeholder={`Option ${idx + 1}`} value={opt} onChange={(e) => { const arr = [...quizOptions]; arr[idx] = e.target.value; setQuizOptions(arr); }} bg={"blackAlpha.600"} border={"none"} />
            </Flex>
        ))}
    </VStack>
)}

							{stickerTab === "questions" && <Input size={"xs"} placeholder='Ask a question...' value={questionPrompt} onChange={(e) => setQuestionPrompt(e.target.value)} bg={"blackAlpha.600"} border={"none"} />}
							{stickerTab === "hashtag" && <Input size={"xs"} placeholder='#Hashtag...' value={hashtagText} onChange={(e) => setHashtagText(e.target.value)} bg={"blackAlpha.600"} border={"none"} />}
							{stickerTab === "countdown" && (
								<Flex gap={2}>
									<Input size={"xs"} placeholder='Event name...' value={countdownTitle} onChange={(e) => setCountdownTitle(e.target.value)} bg={"blackAlpha.600"} border={"none"} />
									<Input size={"xs"} type='datetime-local' value={countdownTarget} onChange={(e) => setCountdownTarget(e.target.value)} bg={"blackAlpha.600"} border={"none"} />
								</Flex>
							)}
						</Box>
					)}

					{mode === "mention" && (
						<Flex bg={"#18181B"} p={3} gap={2} overflowX={"auto"} borderTop={"1px solid"} borderColor={"whiteAlpha.200"}>
							{friendsList.map((f) => (
								<Button key={f.uid} size={"xs"} borderRadius={"full"} colorScheme={mentionedUser?.uid === f.uid ? "pink" : "gray"} onClick={() => { setMentionedUser(f); setMode("none"); }}>
									@{f.username}
								</Button>
							))}
						</Flex>
					)}

					{mode === "draw" && (
						<Flex bg={"#18181B"} p={3} borderTop={"1px solid"} borderColor={"whiteAlpha.200"} justify={"space-between"} align={"center"}>
							<Flex gap={2}>
								{TEXT_COLORS.slice(0, 8).map((c) => (
									<Box key={c} w={"20px"} h={"20px"} borderRadius={"full"} bg={c} cursor={"pointer"} border={drawColor === c ? "2px solid white" : "none"} onClick={() => setDrawColor(c)} />
								))}
							</Flex>
							<Button size={"xs"} colorScheme='red' variant='ghost' onClick={() => { if (drawCanvasRef.current) drawCanvasRef.current.getContext("2d").clearRect(0, 0, 360, 470); setDrawingDataUrl("");setDualPhotoUrl(""); setDualLayout("pip");		setSnapProp(null);
		setPropPos({ x: 50, y: 35 });
		setPropSize(64);
 }}>
								Clear
							</Button>
						</Flex>
					)}
										<Flex p={3} bg={"black"} justify={"space-between"} align={"center"}>
						<Button
							size={"sm"}
							px={5}
							borderRadius={"full"}
							bgGradient='linear(to-r, cyan.500, blue.500, pink.500)'
							color={"white"}
							_hover={{ opacity: 0.9 }}
							leftIcon={<Avatar src={authUser?.profilePicURL} size={"2xs"} />}
							isLoading={isUploading}
							onClick={() => handleUploadStory(false)}
						>
							Your story
						</Button>

						<IconButton
							icon={<BsChevronRight size={18} />}
							size={"md"}
							borderRadius={"full"}
							bg={"white"}
							color={"black"}
							_hover={{ bg: "gray.200" }}
							isLoading={isUploading}
							onClick={() => handleUploadStory(false)}
							aria-label='Share Story'
						/>
					</Flex>



				</ModalBody>
			</ModalContent>
		</Modal>
	);
};

export default StoryCreatorModal;
