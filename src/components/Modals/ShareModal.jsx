import {
	Avatar,
	Box,
	Button,
	Checkbox,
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
	Spinner,
	Text,
	VStack,
} from "@chakra-ui/react";
import { useEffect, useState } from "react";
import { addDoc, arrayUnion, collection, doc, getDocs, query, setDoc, where } from "firebase/firestore";
import { firestore, sendPushAlert } from "../../firebase/firebase";
import useAuthStore from "../../store/authStore";
import useShowToast from "../../hooks/useShowToast";

const ShareModal = ({ isOpen, onClose, sharedItem }) => {
	const authUser = useAuthStore((state) => state.user);
	const showToast = useShowToast();
	const [friends, setFriends] = useState([]);
	const [search, setSearch] = useState("");
	const [selectedUids, setSelectedUids] = useState([]);
	const [note, setNote] = useState("");
	const [isLoading, setIsLoading] = useState(false);
	const [isSending, setIsSending] = useState(false);

	useEffect(() => {
		if (!isOpen || !authUser) return;
		setSelectedUids([]);
		setNote("");
		setSearch("");
		const following = Array.isArray(authUser.following) ? authUser.following : [];
		const followers = Array.isArray(authUser.followers) ? authUser.followers : [];
		const uniqueIds = [...new Set([...following, ...followers])].filter((id) => id !== authUser.uid);

		if (uniqueIds.length === 0) {
			setFriends([]);
			return;
		}
		setIsLoading(true);
		getDocs(query(collection(firestore, "users"), where("uid", "in", uniqueIds.slice(0, 30))))
			.then((snap) => {
				const list = [];
				snap.forEach((d) => list.push(d.data()));
				setFriends(list);
			})
			.catch(() => {})
			.finally(() => setIsLoading(false));
	}, [isOpen, authUser]);

	const toggleSelect = (uid) => {
		setSelectedUids((prev) =>
			prev.includes(uid) ? prev.filter((id) => id !== uid) : [...prev, uid]
		);
	};

	const handleSendToDM = async () => {
		if (!selectedUids.length || !sharedItem || isSending) return;
		setIsSending(true);
		try {
			const isReel = sharedItem.type === "reel";
			const label = isReel ? "Shared a reel" : "Shared a post";
			for (const targetUid of selectedUids) {
				const convId = authUser.uid < targetUid ? `${authUser.uid}_${targetUid}` : `${targetUid}_${authUser.uid}`;
				await setDoc(
					doc(firestore, "conversations", convId),
					{
						participants: [authUser.uid, targetUid],
						lastMessage: note.trim() ? `${label}: ${note.trim()}` : label,
						updatedAt: Date.now(),
						unreadBy: arrayUnion(targetUid),
					},
					{ merge: true }
				);

				await addDoc(collection(firestore, "conversations", convId, "messages"), {
					senderId: authUser.uid,
					text: note.trim(),
					attachment: null,
					sharedMedia: sharedItem,
					createdAt: Date.now(),
					seen: false,
				});

				sendPushAlert({
					recipientUid: targetUid,
					title: `${isReel ? "🎬 Reel" : "🖼️ Post"} from @${authUser.username}`,
					body: note.trim() || `${authUser.username} ${label.toLowerCase()} with you`,
					url: "/chat",
					category: "reels",
				});
			}
			showToast("Sent!", `Shared with ${selectedUids.length} friend(s)!`, "success");
			onClose();
		} catch (error) {
			showToast("Error", error.message, "error");
		} finally {
			setIsSending(false);
		}
	};

	const filteredFriends = friends.filter(
		(f) =>
			f.username?.toLowerCase().includes(search.toLowerCase()) ||
			f.fullName?.toLowerCase().includes(search.toLowerCase())
	);

	return (
		<Modal isOpen={isOpen} onClose={onClose} isCentered size={"sm"}>
			<ModalOverlay bg={"blackAlpha.800"} />
			<ModalContent bg={"gray.900"} color={"white"} border={"1px solid"} borderColor={"whiteAlpha.300"} borderRadius={"xl"}>
				<ModalHeader fontSize={"md"} pb={2}>Share to Friend</ModalHeader>
				<ModalCloseButton />
				<ModalBody>
					{sharedItem && (
						<Flex gap={2.5} p={2} mb={3} bg={"whiteAlpha.100"} borderRadius={"lg"} align={"center"}>
							{sharedItem.thumbnail && (
								<Image src={sharedItem.thumbnail} boxSize={"44px"} borderRadius={"md"} objectFit={"cover"} />
							)}
							<Box overflow={"hidden"} flex={1}>
								<Text fontSize={"xs"} fontWeight={"bold"} color={"blue.300"} textTransform={"uppercase"}>
									{sharedItem.type === "reel" ? "🎬 Reel" : "🖼️ Post"} • @{sharedItem.ownerUsername}
								</Text>
								<Text fontSize={"xs"} color={"gray.300"} noOfLines={1}>
									{sharedItem.caption || "Check this out on MSphere!"}
								</Text>
							</Box>
						</Flex>
					)}

					<Input
						size={"sm"}
						placeholder='Search friends...'
						value={search}
						onChange={(e) => setSearch(e.target.value)}
						bg={"whiteAlpha.100"}
						border={"none"}
						borderRadius={"full"}
						mb={3}
					/>

					{isLoading ? (
						<Flex justify={"center"} py={6}><Spinner /></Flex>
					) : filteredFriends.length === 0 ? (
						<Text fontSize={"xs"} color={"gray.400"} textAlign={"center"} py={4}>
							No friends found to share with.
						</Text>
					) : (
						<VStack align={"stretch"} spacing={2} maxH={"200px"} overflowY={"auto"} mb={3}>
							{filteredFriends.map((f) => {
								const checked = selectedUids.includes(f.uid);
								return (
									<Flex
										key={f.uid}
										p={2}
										borderRadius={"lg"}
										bg={checked ? "whiteAlpha.200" : "transparent"}
										_hover={{ bg: "whiteAlpha.100" }}
										align={"center"}
										justify={"space-between"}
										cursor={"pointer"}
										onClick={() => toggleSelect(f.uid)}
									>
										<Flex align={"center"} gap={2.5}>
											<Avatar src={f.profilePicURL} size={"sm"} />
											<Box>
												<Text fontSize={"xs"} fontWeight={"bold"}>{f.username}</Text>
												<Text fontSize={"10px"} color={"gray.400"}>{f.fullName}</Text>
											</Box>
										</Flex>
										<Checkbox isChecked={checked} colorScheme='blue' pointerEvents={"none"} />
									</Flex>
								);
							})}
						</VStack>
					)}

					{selectedUids.length > 0 && (
						<Input
							size={"sm"}
							placeholder='Write a message (optional)...'
							value={note}
							onChange={(e) => setNote(e.target.value)}
							bg={"whiteAlpha.100"}
							border={"none"}
							borderRadius={"lg"}
						/>
					)}
				</ModalBody>
				<ModalFooter pt={2}>
					<Button
						w={"full"}
						size={"sm"}
						colorScheme='blue'
						isDisabled={selectedUids.length === 0}
						isLoading={isSending}
						onClick={handleSendToDM}
					>
						Send {selectedUids.length > 0 ? `(${selectedUids.length})` : ""}
					</Button>
				</ModalFooter>
			</ModalContent>
		</Modal>
	);
};

export default ShareModal;
