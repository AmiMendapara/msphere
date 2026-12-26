import {
	Box,
	Container,
	Divider,
	Flex,
	Heading,
	SimpleGrid,
	Switch,
	Text,
	VStack,
} from "@chakra-ui/react";
import { doc, updateDoc } from "firebase/firestore";
import { firestore } from "../../firebase/firebase";
import useAuthStore from "../../store/authStore";
import useShowToast from "../../hooks/useShowToast";
import { BsBell, BsCheckCircleFill, BsLock, BsPalette } from "react-icons/bs";

export const APP_THEMES = [
	{
		id: "amoled",
		name: "AMOLED Dark",
		emoji: "🌑",
		bg: "#000000",
		cardBg: "#111111",
		border: "rgba(255,255,255,0.2)",
		previewGrad: "linear(to-br, #000000, #1a1a1a)",
	},
	{
		id: "light",
		name: "Clean Light",
		emoji: "☀️",
		bg: "#f7fafc",
		cardBg: "#ffffff",
		border: "rgba(0,0,0,0.15)",
		previewGrad: "linear(to-br, #ffffff, #e2e8f0)",
	},
	{
		id: "ocean",
		name: "Midnight Ocean",
		emoji: "🌊",
		bg: "#061121",
		cardBg: "#0d1f3a",
		border: "rgba(99,179,237,0.3)",
		previewGrad: "linear(to-br, #061121, #1a365d)",
	},
	{
		id: "rose",
		name: "Sunset Rose",
		emoji: "🌸",
		bg: "#160718",
		cardBg: "#270d2b",
		border: "rgba(246,135,179,0.3)",
		previewGrad: "linear(to-br, #160718, #44154a)",
	},
];

const SettingsPage = () => {
	const authUser = useAuthStore((state) => state.user);
	const setAuthUser = useAuthStore((state) => state.setUser);
	const showToast = useShowToast();

	const currentTheme = authUser?.appTheme || localStorage.getItem("msphere-theme") || "amoled";
	const isPrivate = Boolean(authUser?.isPrivate);
	const prefs = {
		calls: authUser?.notifPrefs?.calls !== false,
		messages: authUser?.notifPrefs?.messages !== false,
		reels: authUser?.notifPrefs?.reels !== false,
		activity: authUser?.notifPrefs?.activity !== false,
	};

	const saveUserSetting = async (patchObj, msg) => {
		if (!authUser?.uid) return;
		try {
			await updateDoc(doc(firestore, "users", authUser.uid), patchObj);
			const updated = { ...authUser, ...patchObj };
			setAuthUser(updated);
			localStorage.setItem("user-info", JSON.stringify(updated));
			if (msg) showToast("Saved", msg, "success");
		} catch (err) {
			showToast("Error", err.message, "error");
		}
	};

	const handleThemeChange = (themeId) => {
		localStorage.setItem("msphere-theme", themeId);
		window.dispatchEvent(new CustomEvent("msphere-theme-change", { detail: themeId }));
		saveUserSetting({ appTheme: themeId }, "App theme updated!");
	};

	return (
		<Container maxW={"container.sm"} py={6} px={4}>
			<Heading size={"lg"} mb={1}>
				Settings ⚙️
			</Heading>
			<Text fontSize={"xs"} opacity={0.7} mb={6}>
				Customize your MSphere theme, account privacy, and notifications
			</Text>

			<VStack spacing={6} align={"stretch"}>
				{/* 1. APP THEMES */}
				<Box p={4} borderRadius={"xl"} border={"1px solid"} borderColor={"whiteAlpha.300"} bg={"whiteAlpha.50"}>
					<Flex align={"center"} gap={2} mb={3}>
						<BsPalette size={18} />
						<Heading size={"sm"}>App Theme & Appearance 🎨</Heading>
					</Flex>
					<SimpleGrid columns={{ base: 2, sm: 4 }} spacing={3}>
						{APP_THEMES.map((t) => {
							const active = currentTheme === t.id;
							return (
								<Box
									key={t.id}
									onClick={() => handleThemeChange(t.id)}
									cursor={"pointer"}
									p={3}
									borderRadius={"lg"}
									border={"2px solid"}
									borderColor={active ? "blue.400" : "whiteAlpha.300"}
									bgGradient={t.previewGrad}
									color={t.id === "light" ? "black" : "white"}
									position={"relative"}
									transition={"all 0.2s"}
									_hover={{ transform: "translateY(-2px)" }}
								>
									{active && (
										<Box position={"absolute"} top={2} right={2} color={"blue.400"}>
											<BsCheckCircleFill size={15} />
										</Box>
									)}
									<Text fontSize={"xl"} mb={1}>{t.emoji}</Text>
									<Text fontSize={"xs"} fontWeight={"bold"}>{t.name}</Text>
								</Box>
							);
						})}
					</SimpleGrid>
				</Box>

				{/* 2. ACCOUNT PRIVACY */}
				<Box p={4} borderRadius={"xl"} border={"1px solid"} borderColor={"whiteAlpha.300"} bg={"whiteAlpha.50"}>
					<Flex align={"center"} gap={2} mb={3}>
						<BsLock size={18} />
						<Heading size={"sm"}>Account Privacy 🔒</Heading>
					</Flex>
					<Flex justify={"space-between"} align={"center"} gap={3}>
						<Box>
							<Text fontSize={"sm"} fontWeight={"bold"}>
								{isPrivate ? "Private Account 🔒" : "Public Account 🌐"}
							</Text>
							<Text fontSize={"xs"} opacity={0.75}>
								{isPrivate
									? "Only approved followers can see your posts, stories & reels."
									: "Anyone on MSphere can see your profile and Explore posts."}
							</Text>
						</Box>
						<Switch
							colorScheme='blue'
							size={"md"}
							isChecked={isPrivate}
							onChange={(e) =>
								saveUserSetting(
									{ isPrivate: e.target.checked },
									e.target.checked ? "Account is now Private 🔒" : "Account is now Public 🌐"
								)
							}
						/>
					</Flex>
				</Box>

				{/* 3. PUSH NOTIFICATIONS */}
				<Box p={4} borderRadius={"xl"} border={"1px solid"} borderColor={"whiteAlpha.300"} bg={"whiteAlpha.50"}>
					<Flex align={"center"} gap={2} mb={3}>
						<BsBell size={18} />
						<Heading size={"sm"}>Push Notifications 🔔</Heading>
					</Flex>
					<VStack spacing={3} align={"stretch"} divider={<Divider borderColor={"whiteAlpha.200"} />}>
						<Flex justify={"space-between"} align={"center"}>
							<Box>
								<Text fontSize={"sm"} fontWeight={"bold"}>Audio & Video Calls 📞</Text>
								<Text fontSize={"xs"} opacity={0.7}>Incoming call alerts & ringtone</Text>
							</Box>
							<Switch
								colorScheme='blue'
								isChecked={prefs.calls}
								onChange={() => saveUserSetting({ notifPrefs: { ...prefs, calls: !prefs.calls } }, "Updated")}
							/>
						</Flex>

						<Flex justify={"space-between"} align={"center"}>
							<Box>
								<Text fontSize={"sm"} fontWeight={"bold"}>Direct Messages 💬</Text>
								<Text fontSize={"xs"} opacity={0.7}>New chat messages from friends</Text>
							</Box>
							<Switch
								colorScheme='blue'
								isChecked={prefs.messages}
								onChange={() => saveUserSetting({ notifPrefs: { ...prefs, messages: !prefs.messages } }, "Updated")}
							/>
						</Flex>

						<Flex justify={"space-between"} align={"center"}>
							<Box>
								<Text fontSize={"sm"} fontWeight={"bold"}>Reels & Post Shares 🎬</Text>
								<Text fontSize={"xs"} opacity={0.7}>When someone shares a reel or post</Text>
							</Box>
							<Switch
								colorScheme='blue'
								isChecked={prefs.reels}
								onChange={() => saveUserSetting({ notifPrefs: { ...prefs, reels: !prefs.reels } }, "Updated")}
							/>
						</Flex>

						<Flex justify={"space-between"} align={"center"}>
							<Box>
								<Text fontSize={"sm"} fontWeight={"bold"}>Follow Requests & Likes ❤️</Text>
								<Text fontSize={"xs"} opacity={0.7}>Requests, post likes & tags</Text>
							</Box>
							<Switch
								colorScheme='blue'
								isChecked={prefs.activity}
								onChange={() => saveUserSetting({ notifPrefs: { ...prefs, activity: !prefs.activity } }, "Updated")}
							/>
						</Flex>
					</VStack>
				</Box>
			</VStack>
		</Container>
	);
};

export default SettingsPage;
