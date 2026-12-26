import {
	Avatar,
	AvatarGroup,
	Box,
	Button,
	Flex,
	Image,
	Modal,
	ModalBody,
	ModalCloseButton,
	ModalContent,
	ModalOverlay,
	Text,
	VStack,
	useDisclosure,
} from "@chakra-ui/react";
import useUserProfileStore from "../../store/userProfileStore";
import useAuthStore from "../../store/authStore";
import EditProfile from "./EditProfile";
import FollowListModal from "./FollowListModal";
import useFollowUser from "../../hooks/useFollowUser";
import useShowToast from "../../hooks/useShowToast";
import React, { useState } from "react";
import { BsCheck2, BsLink45Deg, BsQrCode } from "react-icons/bs";
import { arrayRemove, arrayUnion, doc, updateDoc } from "firebase/firestore";
import { firestore } from "../../firebase/firebase";


const CARD_THEMES = [
	{ name: "Neon Sunset", bg: "linear(to-br, pink.500, orange.400, purple.600)" },
	{ name: "Ocean Blue", bg: "linear(to-br, cyan.500, blue.600, indigo.800)" },
	{ name: "Emerald Vibe", bg: "linear(to-br, teal.400, emerald.600, green.800)" },
	{ name: "Royal Dark", bg: "linear(to-br, gray.800, purple.900, black)" },
];

const ProfileHeader = () => {
	const { userProfile, setUserProfile } = useUserProfileStore();
	const authUser = useAuthStore((state) => state.user);
	const setAuthUser = useAuthStore((state) => state.setUser);
	const showToast = useShowToast();
	const [isBlocking, setIsBlocking] = useState(false);
	const isBlocked = authUser?.blockedUsers?.includes(userProfile?.uid);

	const handleToggleBlock = async () => {
		if (!authUser || !userProfile || isBlocking) return;
		setIsBlocking(true);
		const currentUserRef = doc(firestore, "users", authUser.uid);
		const targetUserRef = doc(firestore, "users", userProfile.uid);
		try {
			if (isBlocked) {
				await updateDoc(currentUserRef, { blockedUsers: arrayRemove(userProfile.uid) });
				const updatedUser = { ...authUser, blockedUsers: (authUser.blockedUsers || []).filter((id) => id !== userProfile.uid) };
				setAuthUser(updatedUser);
				localStorage.setItem("user-info", JSON.stringify(updatedUser));
				showToast("Unblocked", `@${userProfile.username} unblocked`, "success");
			} else {
				await updateDoc(currentUserRef, {
					blockedUsers: arrayUnion(userProfile.uid),
					following: arrayRemove(userProfile.uid),
					followers: arrayRemove(userProfile.uid),
				});
				await updateDoc(targetUserRef, {
					following: arrayRemove(authUser.uid),
					followers: arrayRemove(authUser.uid),
				});
				const updatedUser = {
					...authUser,
					blockedUsers: [...(authUser.blockedUsers || []), userProfile.uid],
					following: (authUser.following || []).filter((id) => id !== userProfile.uid),
					followers: (authUser.followers || []).filter((id) => id !== userProfile.uid),
				};
				setAuthUser(updatedUser);
				localStorage.setItem("user-info", JSON.stringify(updatedUser));
				setUserProfile({
					...userProfile,
					followers: (userProfile.followers || []).filter((id) => id !== authUser.uid),
					following: (userProfile.following || []).filter((id) => id !== authUser.uid),
				});
				showToast("Blocked", `@${userProfile.username} blocked`, "info");
			}
		} catch (error) {
			showToast("Error", error.message, "error");
		} finally {
			setIsBlocking(false);
		}
	};

	const { isOpen, onOpen, onClose } = useDisclosure();
	const { isOpen: isListOpen, onOpen: onListOpen, onClose: onListClose } = useDisclosure();
	const { isOpen: isQrOpen, onOpen: onQrOpen, onClose: onQrClose } = useDisclosure();
	const [listType, setListType] = useState("Followers");
	const [themeIdx, setThemeIdx] = useState(0);
	const [copied, setCopied] = useState(false);

	const { isFollowing, isRequested, isUpdating, handleFollowUser } = useFollowUser(userProfile?.uid);
	const visitingOwnProfileAndAuth = authUser && authUser.username === userProfile?.username;
	const visitingAnotherProfileAndAuth = authUser && authUser.username !== userProfile?.username;

	if (!userProfile) {
		return null;
	}
		

	const openFollowList = (type) => {
		setListType(type);
		onListOpen();
	};

	const profileUrl = `${window.location.origin}/${userProfile.username}`;
	const qrImageUrl = `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(profileUrl)}&bgcolor=ffffff&color=000000&margin=6`;

	const handleCopyProfileLink = () => {
		if (navigator.clipboard) {
			navigator.clipboard.writeText(profileUrl).catch(() => {});
		}
		setCopied(true);
		showToast("Copied!", "Profile link copied to clipboard", "success");
		setTimeout(() => setCopied(false), 2000);
	};

	return (
		<Flex gap={{ base: 4, sm: 10 }} py={10} direction={{ base: "column", sm: "row" }}>
			<AvatarGroup size={{ base: "xl", md: "2xl" }} justifySelf={"center"} alignSelf={"flex-start"} mx={"auto"}>
				<Avatar src={userProfile.profilePicURL} alt='Profile picture' />
			</AvatarGroup>

			<VStack alignItems={"start"} gap={2} mx={"auto"} flex={1}>
				<Flex
					gap={3}
					direction={{ base: "column", sm: "row" }}
					justifyContent={{ base: "center", sm: "flex-start" }}
					alignItems={"center"}
					w={"full"}
				>
					<Text fontSize={{ base: "sm", md: "lg" }}>{userProfile.username}</Text>
					{visitingOwnProfileAndAuth && (
						<Flex gap={2.5} alignItems={"center"} justifyContent={"center"}>
							<Button
								bg={"white"}
								color={"black"}
								_hover={{ bg: "whiteAlpha.800" }}
								size={{ base: "xs", md: "sm" }}
								onClick={onOpen}
							>
								Edit Profile
							</Button>
							<Button
								bg={"whiteAlpha.200"}
								color={"white"}
								_hover={{ bg: "whiteAlpha.300" }}
								size={{ base: "xs", md: "sm" }}
								leftIcon={<BsQrCode />}
								onClick={onQrOpen}
							>
								Share Profile
							</Button>
						</Flex>
					)}
					{visitingAnotherProfileAndAuth && (
						<Flex gap={2.5} alignItems={"center"} justifyContent={"center"}>
							<Button
								bg={isRequested ? "whiteAlpha.200" : "blue.500"}
								color={"white"}
								_hover={{ bg: isRequested ? "whiteAlpha.300" : "blue.600" }}
								size={{ base: "xs", md: "sm" }}
								onClick={handleFollowUser}
								isLoading={isUpdating}
							>
								{isFollowing ? "Unfollow" : isRequested ? "Requested" : "Follow"}
							</Button>
							<Button
								bg={"whiteAlpha.200"}
								color={"white"}
								_hover={{ bg: "whiteAlpha.300" }}
								size={{ base: "xs", md: "sm" }}
								leftIcon={<BsQrCode />}
								onClick={onQrOpen}
							>
								Share
							</Button>
														<Button
								size={{ base: "xs", md: "sm" }}
								colorScheme={isBlocked ? "gray" : "red"}
								variant={isBlocked ? "solid" : "outline"}
								onClick={handleToggleBlock}
								isLoading={isBlocking}
							>
								{isBlocked ? "Unblock" : "Block"}
							</Button>

						</Flex>
					)}
				</Flex>

				<Flex alignItems={"center"} gap={{ base: 2, sm: 4 }}>
					<Text fontSize={{ base: "xs", md: "sm" }}>
						<Text as='span' fontWeight={"bold"} mr={1}>
							{userProfile.posts?.length || 0}
						</Text>
						Posts
					</Text>
					<Text
						fontSize={{ base: "xs", md: "sm" }}
						cursor={"pointer"}
						_hover={{ opacity: 0.8 }}
						onClick={() => openFollowList("Followers")}
					>
						<Text as='span' fontWeight={"bold"} mr={1}>
							{userProfile.followers?.length || 0}
						</Text>
						Followers
					</Text>
					<Text
						fontSize={{ base: "xs", md: "sm" }}
						cursor={"pointer"}
						_hover={{ opacity: 0.8 }}
						onClick={() => openFollowList("Following")}
					>
						<Text as='span' fontWeight={"bold"} mr={1}>
							{userProfile.following?.length || 0}
						</Text>
						Following
					</Text>
				</Flex>
				<Flex alignItems={"center"} gap={4}>
					<Text fontSize={"sm"} fontWeight={"bold"}>
						{userProfile.fullName}
					</Text>
				</Flex>
				<Text fontSize={"sm"}>{userProfile.bio}</Text>
			</VStack>

			{isOpen && <EditProfile isOpen={isOpen} onClose={onClose} />}
			<FollowListModal
				isOpen={isListOpen}
				onClose={onListClose}
				title={listType}
				userIds={listType === "Followers" ? userProfile.followers : userProfile.following}
			/>

			<Modal isOpen={isQrOpen} onClose={onQrClose} isCentered size={"sm"}>
				<ModalOverlay bg={"blackAlpha.800"} backdropFilter='blur(6px)' />
				<ModalContent bg={"transparent"} boxShadow={"none"} px={3}>
					<ModalCloseButton color={"white"} zIndex={10} />
					<ModalBody p={0}>
						<Box
							bgGradient={CARD_THEMES[themeIdx].bg}
							p={6}
							borderRadius={"3xl"}
							textAlign={"center"}
							color={"white"}
							boxShadow={"0 20px 50px rgba(0,0,0,0.8)"}
							border={"1px solid"}
							borderColor={"whiteAlpha.400"}
						>
							<Avatar src={userProfile.profilePicURL} size={"lg"} border={"3px solid white"} mb={2} />
							<Text fontSize={"lg"} fontWeight={"900"} letterSpacing={"1px"}>
								@{userProfile.username}
							</Text>
							{userProfile.fullName && (
								<Text fontSize={"xs"} opacity={0.85} mb={4}>
									{userProfile.fullName}
								</Text>
							)}

							<Box bg={"white"} p={3} borderRadius={"2xl"} display={"inline-block"} boxShadow={"lg"} mb={4}>
								<Image src={qrImageUrl} boxSize={"170px"} alt='Profile QR Code' />
							</Box>

							<Text fontSize={"10px"} fontWeight={"bold"} letterSpacing={"2px"} opacity={0.8} mb={3}>
								SCAN TO VIEW ON MSPHERE
							</Text>

							<Flex justify={"center"} gap={2} mb={4}>
								{CARD_THEMES.map((t, i) => (
									<Box
										key={t.name}
										w={"22px"}
										h={"22px"}
										borderRadius={"full"}
										bgGradient={t.bg}
										cursor={"pointer"}
										border={themeIdx === i ? "2.5px solid white" : "1px solid rgba(255,255,255,0.4)"}
										onClick={() => setThemeIdx(i)}
									/>
								))}
							</Flex>

							<Button
								w={"full"}
								size={"sm"}
								bg={"white"}
								color={"black"}
								_hover={{ bg: "gray.100" }}
								borderRadius={"full"}
								leftIcon={copied ? <BsCheck2 size={16} /> : <BsLink45Deg size={18} />}
								onClick={handleCopyProfileLink}
							>
								{copied ? "Link Copied!" : "Copy Profile Link"}
							</Button>
						</Box>
					</ModalBody>
				</ModalContent>
			</Modal>
		</Flex>
	);
};

export default ProfileHeader;
