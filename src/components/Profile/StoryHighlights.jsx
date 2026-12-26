import {
	Avatar,
	Box,
	Button,
	Checkbox,
	Divider,
	Flex,
	IconButton,
	Image,
	Input,
	Modal,
	ModalBody,
	ModalCloseButton,
	ModalContent,
	ModalFooter,
	ModalHeader,
	ModalOverlay,
	Text,
	useDisclosure,
	VStack,
} from "@chakra-ui/react";
import { useEffect, useRef, useState } from "react";
import { addDoc, collection, deleteDoc, doc, onSnapshot, query, updateDoc, where } from "firebase/firestore";
import { firestore } from "../../firebase/firebase";
import useAuthStore from "../../store/authStore";
import useShowToast from "../../hooks/useShowToast";
import { BsImage, BsPencil, BsPlus, BsTrash } from "react-icons/bs";

const compressHighlightImg = (dataUrl, maxWidth = 720) => {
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

const StoryHighlights = ({ userProfile }) => {
	const authUser = useAuthStore((state) => state.user);
	const showToast = useShowToast();
	const targetUid = userProfile?.uid || userProfile?.id || authUser?.uid;
	const isOwnProfile = Boolean(authUser?.uid && (!userProfile?.uid || authUser.uid === userProfile.uid || authUser.username === userProfile.username));

	const [highlights, setHighlights] = useState([]);
	const [userStories, setUserStories] = useState([]);
	const [selectedStoryIds, setSelectedStoryIds] = useState([]);
	const [title, setTitle] = useState("");
	const [isSaving, setIsSaving] = useState(false);

	const [activeHighlight, setActiveHighlight] = useState(null);
	const [slideIdx, setSlideIdx] = useState(0);
	const [editingHighlight, setEditingHighlight] = useState(null);
	const [editTitle, setEditTitle] = useState("");
	const [editItems, setEditItems] = useState([]);
	const [editCoverURL, setEditCoverURL] = useState("");
	const [addStoryIds, setAddStoryIds] = useState([]);

	const audioRef = useRef(null);
	const editPhotoInputRef = useRef(null);
	const coverInputRef = useRef(null);


	const { isOpen, onOpen, onClose } = useDisclosure();

	useEffect(() => {
		if (!targetUid) return;
		const q = query(collection(firestore, "highlights"), where("userId", "==", targetUid));
		const unsub = onSnapshot(q, (snap) => {
			const list = [];
			snap.forEach((d) => list.push({ id: d.id, ...d.data() }));
			list.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
			setHighlights(list);
		});
		return () => unsub();
	}, [targetUid]);

	useEffect(() => {
		if ((!isOpen && !editingHighlight) || !authUser?.uid) return;
		const q = query(collection(firestore, "stories"), where("userId", "==", authUser.uid));
		const unsub = onSnapshot(q, (snap) => {
			const list = [];
			snap.forEach((d) => list.push({ id: d.id, ...d.data() }));
			list.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
			setUserStories(list);
		});
		return () => unsub();
	}, [isOpen, editingHighlight, authUser?.uid]);

	const currentSlide = activeHighlight?.items?.[slideIdx] || null;

	useEffect(() => {
		if (currentSlide?.songURL && audioRef.current) {
			audioRef.current.currentTime = currentSlide.songStartSec || 0;
			audioRef.current.play().catch(() => {});
		}
	}, [activeHighlight?.id, slideIdx]);

	const handleCreateHighlight = async () => {
		if (!title.trim() || selectedStoryIds.length === 0) {
			showToast("Required", "Enter a title and select at least 1 story.", "error");
			return;
		}
		setIsSaving(true);
		try {
			const chosen = userStories.filter((s) => selectedStoryIds.includes(s.id)).map((s) => ({
				imageURL: s.imageURL,
				mediaType: s.mediaType || "image",
				caption: s.caption || "",
				songURL: s.songURL || "",
				songName: s.songName || "",
				songStartSec: s.songStartSec || 0,
			}));
			await addDoc(collection(firestore, "highlights"), {
				userId: authUser.uid,
				title: title.trim(),
				coverURL: chosen[0]?.imageURL || "",
				items: chosen,
				createdAt: Date.now(),
			});
			showToast("Saved", "Highlight added to profile!", "success");
			setTitle("");
			setSelectedStoryIds([]);
			onClose();
		} catch (e) { showToast("Error", e.message, "error"); }
		finally { setIsSaving(false); }
	};

	const openEditHighlight = (hl) => {
		setActiveHighlight(null);
		setEditingHighlight(hl);
		setEditTitle(hl.title || "");
		setEditItems(Array.isArray(hl.items) ? [...hl.items] : []);
		setEditCoverURL(hl.coverURL || hl.items?.[0]?.imageURL || "");
		setAddStoryIds([]);
	};

	const handleUploadPhotoToHighlight = (e) => {
		const file = e.target.files?.[0];
		if (!file) return;
		const reader = new FileReader();
		reader.onload = async () => {
			const compressed = await compressHighlightImg(reader.result, 720);
			const newItem = {
				imageURL: compressed,
				mediaType: "image",
				caption: "",
				songURL: "",
				songName: "",
				songStartSec: 0,
			};
			setEditItems((prev) => [...prev, newItem]);
			if (!editCoverURL) setEditCoverURL(compressed);
		};
		reader.readAsDataURL(file);
		e.target.value = "";
	};

		const handleUploadCoverOnly = (e) => {
		const file = e.target.files?.[0];
		if (!file) return;
		const reader = new FileReader();
		reader.onload = async () => {
			const compressed = await compressHighlightImg(reader.result, 500);
			setEditCoverURL(compressed);
			showToast("Cover Selected", "Click 'Save Changes' to apply new cover!", "info");
		};
		reader.readAsDataURL(file);
		e.target.value = "";
	};

	const handleRemoveEditSlide = (indexToRemove) => {
		const nextItems = editItems.filter((_, idx) => idx !== indexToRemove);
		setEditItems(nextItems);
		if (editCoverURL === editItems[indexToRemove]?.imageURL) {
			setEditCoverURL(nextItems[0]?.imageURL || "");
		}
	};

	const handleSaveEditedHighlight = async () => {
		if (!editingHighlight || !editTitle.trim()) {
			showToast("Required", "Highlight title cannot be empty.", "error");
			return;
		}
		setIsSaving(true);
		try {
			const extraFromStories = userStories
				.filter((s) => addStoryIds.includes(s.id))
				.map((s) => ({
					imageURL: s.imageURL,
					mediaType: s.mediaType || "image",
					caption: s.caption || "",
					songURL: s.songURL || "",
					songName: s.songName || "",
					songStartSec: s.songStartSec || 0,
				}));

			const finalItems = [...editItems, ...extraFromStories];
			if (finalItems.length === 0) {
				await deleteDoc(doc(firestore, "highlights", editingHighlight.id));
				showToast("Deleted", "Empty highlight removed.", "info");
				setEditingHighlight(null);
				return;
			}

			const finalCover = editCoverURL || finalItems[0]?.imageURL || "";


			await updateDoc(doc(firestore, "highlights", editingHighlight.id), {
				title: editTitle.trim(),
				coverURL: finalCover,
				items: finalItems,
			});
			showToast("Updated!", "Highlight saved successfully!", "success");
			setEditingHighlight(null);
		} catch (e) {
			showToast("Error", e.message, "error");
		} finally {
			setIsSaving(false);
		}
	};

	const handleDeleteHighlight = async (id) => {
		if (!window.confirm("Delete this entire highlight?")) return;
		try {
			await deleteDoc(doc(firestore, "highlights", id));
			setActiveHighlight(null);
			setEditingHighlight(null);
			showToast("Deleted", "Highlight removed", "info");
		} catch (e) {}
	};
	return (
		<Flex gap={4} overflowX={"auto"} pt={5} pb={2} px={2} w={"full"}>
			{isOwnProfile && (
				<VStack spacing={1} cursor={"pointer"} minW={"68px"} onClick={onOpen}>
					<Flex w={"62px"} h={"62px"} borderRadius={"full"} border={"1.5px solid"} borderColor={"whiteAlpha.500"} align={"center"} justify={"center"} bg={"whiteAlpha.100"} _hover={{ bg: "whiteAlpha.200" }}>
						<BsPlus size={28} color='white' />
					</Flex>
					<Text fontSize={"11px"} color={"gray.300"}>New</Text>
				</VStack>
			)}

			{highlights.map((hl) => (
				<VStack key={hl.id} spacing={1} cursor={"pointer"} minW={"68px"} onClick={() => { setActiveHighlight(hl); setSlideIdx(0); }}>
					<Box p={"2px"} borderRadius={"full"} border={"1.5px solid"} borderColor={"whiteAlpha.500"}>
						<Avatar src={hl.coverURL} size={"md"} />
					</Box>
					<Text fontSize={"11px"} color={"white"} noOfLines={1} maxW={"68px"}>{hl.title}</Text>
				</VStack>
			))}


			{/* Create Highlight Modal */}
			<Modal isOpen={isOpen} onClose={onClose} isCentered size={"md"}>
				<ModalOverlay />
				<ModalContent bg={"gray.900"} color={"white"}>
					<ModalHeader fontSize={"md"}>New Story Highlight</ModalHeader>
					<ModalCloseButton />
					<ModalBody>
						<Input size={"sm"} placeholder='Highlight Name (e.g. Travel ✈️, Memories)' value={title} onChange={(e) => setTitle(e.target.value)} mb={3} bg={"whiteAlpha.100"} border={"none"} />
						<Text fontSize={"xs"} color={"gray.400"} mb={2}>Select from your stories:</Text>
						<Flex gap={2} flexWrap={"wrap"} maxH={"240px"} overflowY={"auto"}>
							{userStories.length === 0 ? <Text fontSize={"xs"} color={"gray.500"}>Post a story first to add it to Highlights!</Text> : userStories.map((st) => {
								const checked = selectedStoryIds.includes(st.id);
								return (
									<Box key={st.id} position={"relative"} w={"80px"} h={"110px"} borderRadius={"md"} overflow={"hidden"} border={checked ? "2px solid #38BDF8" : "1px solid gray"} cursor={"pointer"} onClick={() => setSelectedStoryIds((prev) => checked ? prev.filter((i) => i !== st.id) : [...prev, st.id])}>
										<Image src={st.imageURL} w={"full"} h={"full"} objectFit={"cover"} />
										<Checkbox isChecked={checked} position={"absolute"} top={1} right={1} pointerEvents={"none"} />
									</Box>
								);
							})}
						</Flex>
					</ModalBody>
					<ModalFooter gap={2}>
						<Button size={"sm"} variant='ghost' onClick={onClose}>Cancel</Button>
						<Button size={"sm"} colorScheme='blue' isLoading={isSaving} onClick={handleCreateHighlight}>Add Highlight</Button>
					</ModalFooter>
				</ModalContent>
			</Modal>

						{/* View Highlight Modal */}
			<Modal isOpen={!!activeHighlight} onClose={() => setActiveHighlight(null)} isCentered size={"md"}>
				<ModalOverlay bg={"blackAlpha.900"} />
				<ModalContent bg={"black"} color={"white"} border={"1px solid"} borderColor={"whiteAlpha.300"}>
					{currentSlide && (
						<Box position={"relative"} h={"540px"} display={"flex"} flexDirection={"column"} justifyContent={"space-between"}>
							{currentSlide.songURL && <audio ref={audioRef} src={currentSlide.songURL} loop />}
							<Flex p={3} justify={"space-between"} align={"center"}>
								<Text fontWeight={"bold"} fontSize={"sm"}>
									{activeHighlight.title} ({slideIdx + 1}/{activeHighlight.items.length})
								</Text>
								<Flex gap={1.5} align={"center"}>
									{isOwnProfile && (
										<>
											<Button size={"xs"} colorScheme='blue' leftIcon={<BsPencil />} onClick={() => openEditHighlight(activeHighlight)}>
												Edit
											</Button>
											<IconButton
												icon={<BsTrash />}
												size={"xs"}
												colorScheme='red'
												variant='ghost'
												onClick={() => handleDeleteHighlight(activeHighlight.id)}
												aria-label='Delete'
											/>
										</>
									)}
									<ModalCloseButton position={"static"} />
								</Flex>
							</Flex>
							<Flex
								flex={1}
								align={"center"}
								justify={"center"}
								position={"relative"}
								onClick={() => setSlideIdx((prev) => (prev + 1 < activeHighlight.items.length ? prev + 1 : 0))}
								cursor={"pointer"}
							>
								{currentSlide.mediaType === "video" ? (
									<video src={currentSlide.imageURL} autoPlay loop playsInline style={{ maxHeight: "420px" }} />
								) : (
									<Image src={currentSlide.imageURL} maxH={"420px"} objectFit={"contain"} />
								)}
								{currentSlide.caption && (
									<Text position={"absolute"} bottom={4} bg={"blackAlpha.700"} px={3} py={1} borderRadius={"md"} fontSize={"sm"}>
										{currentSlide.caption}
									</Text>
								)}
							</Flex>
						</Box>
					)}
				</ModalContent>
			</Modal>

			{/* Edit Highlight Modal */}
			<Modal isOpen={!!editingHighlight} onClose={() => setEditingHighlight(null)} isCentered size={"md"}>
				<ModalOverlay bg={"blackAlpha.800"} />
				<ModalContent bg={"gray.900"} color={"white"} border={"1px solid"} borderColor={"whiteAlpha.300"}>
					<ModalHeader fontSize={"md"}>Edit Highlight ✏️</ModalHeader>
					<ModalCloseButton />
										<ModalBody maxH={"460px"} overflowY={"auto"}>
						<input type='file' accept='image/*' hidden ref={editPhotoInputRef} onChange={handleUploadPhotoToHighlight} />
						<input type='file' accept='image/*' hidden ref={coverInputRef} onChange={handleUploadCoverOnly} />

						<Flex direction={"column"} align={"center"} mb={4}>
							<Box p={"2px"} borderRadius={"full"} border={"2px solid"} borderColor={"blue.400"} mb={2}>
								<Avatar src={editCoverURL} size={"lg"} />
							</Box>
							<Button size={"xs"} variant='outline' colorScheme='blue' onClick={() => coverInputRef.current.click()}>
								Edit Cover Photo
							</Button>
						</Flex>

						<Text fontSize={"xs"} color={"gray.400"} mb={1}>Highlight Name</Text>

						<Input
							size={"sm"}
							value={editTitle}
							onChange={(e) => setEditTitle(e.target.value)}
							placeholder='Highlight Title'
							bg={"whiteAlpha.100"}
							border={"none"}
							mb={4}
						/>

						<Flex justify={"space-between"} align={"center"} mb={2}>
							<Text fontSize={"xs"} color={"gray.400"}>Current Photos ({editItems.length}) — Tap to set Cover</Text>
							<Button size={"xs"} leftIcon={<BsImage />} colorScheme='pink' onClick={() => editPhotoInputRef.current.click()}>
								+ Upload Photo
							</Button>
						</Flex>

						<Flex gap={2} flexWrap={"wrap"} mb={4}>
							{editItems.map((item, idx) => {
								const isCover = editCoverURL === item.imageURL;
								return (
									<Box
										key={idx}
										position={"relative"}
										w={"80px"}
										h={"110px"}
										borderRadius={"md"}
										overflow={"hidden"}
										border={isCover ? "2.5px solid #38BDF8" : "1px solid gray"}
										cursor={"pointer"}
										onClick={() => setEditCoverURL(item.imageURL)}
									>
										<Image src={item.imageURL} w={"full"} h={"full"} objectFit={"cover"} />
										{isCover && (
											<Box position={"absolute"} bottom={0} left={0} right={0} bg={"blue.500"} fontSize={"9px"} fontWeight={"bold"} textAlign={"center"}>
												COVER
											</Box>
										)}
										<IconButton
											icon={<BsTrash size={11} />}
											size={"xs"}
											colorScheme='red'
											position={"absolute"}
											top={1}
											right={1}
											onClick={(e) => {
												e.stopPropagation();
												handleRemoveEditSlide(idx);
											}}
											aria-label='Remove slide'
										/>
									</Box>
								);
							})}
						</Flex>

						{userStories.length > 0 && (
							<>
								<Divider my={3} borderColor={"whiteAlpha.200"} />
								<Text fontSize={"xs"} color={"gray.400"} mb={2}>+ Add More From Your Stories:</Text>
								<Flex gap={2} flexWrap={"wrap"}>
									{userStories.map((st) => {
										const checked = addStoryIds.includes(st.id);
										return (
											<Box
												key={st.id}
												position={"relative"}
												w={"80px"}
												h={"110px"}
												borderRadius={"md"}
												overflow={"hidden"}
												border={checked ? "2px solid #48BB78" : "1px solid gray"}
												cursor={"pointer"}
												onClick={() => setAddStoryIds((prev) => (checked ? prev.filter((i) => i !== st.id) : [...prev, st.id]))}
											>
												<Image src={st.imageURL} w={"full"} h={"full"} objectFit={"cover"} />
												<Checkbox isChecked={checked} colorScheme='green' position={"absolute"} top={1} right={1} pointerEvents={"none"} />
											</Box>
										);
									})}
								</Flex>
							</>
						)}
					</ModalBody>
					<ModalFooter justifyContent={"space-between"}>
						<Button size={"xs"} colorScheme='red' variant='ghost' leftIcon={<BsTrash />} onClick={() => handleDeleteHighlight(editingHighlight.id)}>
							Delete Highlight
						</Button>
						<Flex gap={2}>
							<Button size={"sm"} variant='ghost' onClick={() => setEditingHighlight(null)}>Cancel</Button>
							<Button size={"sm"} colorScheme='blue' isLoading={isSaving} onClick={handleSaveEditedHighlight}>
								Save Changes
							</Button>
						</Flex>
					</ModalFooter>
				</ModalContent>
			</Modal>
		</Flex>
	);
};

export default StoryHighlights;

