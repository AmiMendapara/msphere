import {
	Avatar,
	Badge,
	Box,
	Button,
	Checkbox,
	Container,
	Divider,
	Flex,
	Heading,
	Input,
	SimpleGrid,
	Spinner,
	Switch,
	Text,
	VStack,
} from "@chakra-ui/react";
import { useEffect, useState } from "react";
import { arrayRemove, collection, doc, getDoc, getDocs, query, updateDoc, where } from "firebase/firestore";
import { firestore } from "../../firebase/firebase";
import useAuthStore from "../../store/authStore";
import useShowToast from "../../hooks/useShowToast";
import { BsBell, BsCheckCircleFill, BsClockHistory, BsEyeSlash, BsLock, BsPalette, BsPersonSlash } from "react-icons/bs";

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

	const [connections, setConnections] = useState([]);
	const [isLoadingUsers, setIsLoadingUsers] = useState(false);
	const [userSearch, setUserSearch] = useState("");
		const [blockedProfiles, setBlockedProfiles] = useState([]);
	const [weekData, setWeekData] = useState([]);
	const [todayMinutes, setTodayMinutes] = useState(0);
	const [dailyLimit, setDailyLimit] = useState(60);

	useEffect(() => {
		if (!authUser?.uid) return;
		const ids = authUser.blockedUsers || [];
		if (!ids.length) return setBlockedProfiles([]);
		Promise.all(ids.map((id) => getDoc(doc(firestore, "users", id)))).then((snaps) =>
			setBlockedProfiles(snaps.filter((s) => s.exists()).map((s) => ({ uid: s.id, ...s.data() })))
		);
	}, [authUser?.uid, authUser?.blockedUsers]);

	useEffect(() => {
		if (!authUser?.uid) return;
		setDailyLimit(Number(localStorage.getItem(`msphere_daily_limit_${authUser.uid}`)) || 60);
		const stats = JSON.parse(localStorage.getItem(`msphere_screentime_${authUser.uid}`) || "{}");
		const days = [];
		for (let i = 6; i >= 0; i--) {
			const d = new Date();
			d.setDate(d.getDate() - i);
			const dateStr = d.toISOString().split("T")[0];
			const mins = stats[dateStr] || 0;
			if (i === 0) setTodayMinutes(mins);
			days.push({ dateStr, dayName: d.toLocaleDateString("en-US", { weekday: "short" }), mins });
		}
		setWeekData(days);
	}, [authUser?.uid]);

	const handleUnblockUser = async (targetUid) => {
		await updateDoc(doc(firestore, "users", authUser.uid), { blockedUsers: arrayRemove(targetUid) });
		const updated = { ...authUser, blockedUsers: (authUser.blockedUsers || []).filter((id) => id !== targetUid) };
		setAuthUser(updated);
		localStorage.setItem("user-info", JSON.stringify(updated));
		setBlockedProfiles((prev) => prev.filter((u) => u.uid !== targetUid));
		showToast("Unblocked", "User unblocked", "success");
	};


	const currentTheme = authUser?.appTheme || localStorage.getItem("msphere-theme") || "amoled";
	const isPrivate = Boolean(authUser?.isPrivate);
	const storyPrivacy = {
		mode: authUser?.storyPrivacy?.mode || "everyone",
		hiddenFrom: Array.isArray(authUser?.storyPrivacy?.hiddenFrom) ? authUser.storyPrivacy.hiddenFrom : [],
		onlyShareWith: Array.isArray(authUser?.storyPrivacy?.onlyShareWith) ? authUser.storyPrivacy.onlyShareWith : [],
	};
	const prefs = {
		calls: authUser?.notifPrefs?.calls !== false,
		messages: authUser?.notifPrefs?.messages !== false,
		reels: authUser?.notifPrefs?.reels !== false,
		activity: authUser?.notifPrefs?.activity !== false,
	};

	useEffect(() => {
		if (!authUser?.uid) return;
		const followers = Array.isArray(authUser.followers) ? authUser.followers : [];
		const following = Array.isArray(authUser.following) ? authUser.following : [];
		const uniqueIds = [...new Set([...followers, ...following])].filter((id) => id !== authUser.uid);
		if (uniqueIds.length === 0) {
			setConnections([]);
			return;
		}
		setIsLoadingUsers(true);
		getDocs(query(collection(firestore, "users"), where("uid", "in", uniqueIds.slice(0, 30))))
			.then((snap) => {
				const list = [];
				snap.forEach((d) => list.push(d.data()));
				setConnections(list);
			})
			.catch(() => {})
			.finally(() => setIsLoadingUsers(false));
	}, [authUser?.uid]);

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

	const handleStoryModeChange = (newMode) => {
		saveUserSetting(
			{ storyPrivacy: { ...storyPrivacy, mode: newMode } },
			newMode === "hide"
				? "Story mode: Hide from selected"
				: newMode === "only"
				? "Story mode: Only share with selected"
				: "Story mode: Visible to all followers"
		);
	};

	const toggleStoryUser = (targetUid) => {
		if (storyPrivacy.mode === "hide") {
			const exists = storyPrivacy.hiddenFrom.includes(targetUid);
			const nextList = exists
				? storyPrivacy.hiddenFrom.filter((id) => id !== targetUid)
				: [...storyPrivacy.hiddenFrom, targetUid];
			saveUserSetting({ storyPrivacy: { ...storyPrivacy, hiddenFrom: nextList } });
		} else if (storyPrivacy.mode === "only") {
			const exists = storyPrivacy.onlyShareWith.includes(targetUid);
			const nextList = exists
				? storyPrivacy.onlyShareWith.filter((id) => id !== targetUid)
				: [...storyPrivacy.onlyShareWith, targetUid];
			saveUserSetting({ storyPrivacy: { ...storyPrivacy, onlyShareWith: nextList } });
		}
	};

	const filteredUsers = connections.filter(
		(u) =>
			u.username?.toLowerCase().includes(userSearch.toLowerCase()) ||
			u.fullName?.toLowerCase().includes(userSearch.toLowerCase())
	);
	return (
		<Container maxW={"container.sm"} py={6} px={4}>
			<Heading size={"lg"} mb={1}>
				Settings ⚙️
			</Heading>
			<Text fontSize={"xs"} opacity={0.7} mb={6}>
				Customize your MSphere theme, privacy, story audience, and notifications
			</Text>

			<VStack spacing={6} align={"stretch"}>
								{/* Screen Time Box */}
				<Box p={4} borderRadius={"xl"} border={"1px solid"} borderColor={"whiteAlpha.300"} bg={"whiteAlpha.50"}>
					<Flex justify={"space-between"} mb={2}>
						<Flex align={"center"} gap={2}><BsClockHistory size={18} /><Heading size={"sm"}>Screen Time ⏳</Heading></Flex>
						<Badge colorScheme='blue'>Today: {todayMinutes}m</Badge>
					</Flex>
					<Flex justify={"space-between"} align={"flex-end"} h={"110px"} mb={3} px={2} pt={3} bg={"blackAlpha.400"} borderRadius={"lg"}>
						{weekData.map((d) => (
							<VStack key={d.dateStr} spacing={1} flex={1}>
								<Text fontSize={"10px"}>{d.mins}m</Text>
								<Box w={"16px"} h={`${Math.max(Math.min((d.mins / Math.max(dailyLimit, 60)) * 70, 70), 5)}px`} bg={d.mins >= dailyLimit ? "red.400" : "blue.400"} borderRadius={"sm"} />
								<Text fontSize={"10px"}>{d.dayName}</Text>
							</VStack>
						))}
					</Flex>
					<Flex gap={2} align={"center"}>
						<Text fontSize={"xs"}>Daily Limit (mins):</Text>
						<Input type='number' size={"xs"} w={"70px"} value={dailyLimit} onChange={(e) => setDailyLimit(Number(e.target.value))} />
						<Button size={"xs"} colorScheme='blue' onClick={() => { localStorage.setItem(`msphere_daily_limit_${authUser.uid}`, dailyLimit); showToast("Saved", "Limit updated", "success"); }}>Save</Button>
					</Flex>
				</Box>

				{/* Blocked Users Box */}
				<Box p={4} borderRadius={"xl"} border={"1px solid"} borderColor={"whiteAlpha.300"} bg={"whiteAlpha.50"}>
					<Flex align={"center"} gap={2} mb={3}><BsPersonSlash size={18} /><Heading size={"sm"}>Blocked Accounts 🚫</Heading></Flex>
					{blockedProfiles.length === 0 ? (
						<Text fontSize={"xs"} opacity={0.6}>No blocked accounts.</Text>
					) : (
						<VStack align={"stretch"} spacing={2}>
							{blockedProfiles.map((u) => (
								<Flex key={u.uid} justify={"space-between"} align={"center"}>
									<Flex align={"center"} gap={2}>
										<Avatar src={u.profilePicURL} size={"xs"} />
										<Text fontSize={"xs"} fontWeight={"bold"}>{u.username}</Text>
									</Flex>
									<Button size={"xs"} colorScheme='blue' variant='outline' onClick={() => handleUnblockUser(u.uid)}>Unblock</Button>
								</Flex>
							))}
						</VStack>
					)}
				</Box>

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

				<Box p={4} borderRadius={"xl"} border={"1px solid"} borderColor={"whiteAlpha.300"} bg={"whiteAlpha.50"}>
					<Flex align={"center"} justify={"space-between"} mb={3}>
						<Flex align={"center"} gap={2}>
							<BsEyeSlash size={18} />
							<Heading size={"sm"}>Story Privacy 👁️</Heading>
						</Flex>
						{storyPrivacy.mode === "hide" && (
							<Badge colorScheme='red' borderRadius='full' px={2}>
								Hidden from {storyPrivacy.hiddenFrom.length}
							</Badge>
						)}
						{storyPrivacy.mode === "only" && (
							<Badge colorScheme='green' borderRadius='full' px={2}>
								Shared with {storyPrivacy.onlyShareWith.length}
							</Badge>
						)}
					</Flex>

					<Flex gap={2} flexWrap={"wrap"} mb={3}>
						<Button
							size={"xs"}
							borderRadius={"full"}
							colorScheme={storyPrivacy.mode === "everyone" ? "blue" : "gray"}
							variant={storyPrivacy.mode === "everyone" ? "solid" : "outline"}
							onClick={() => handleStoryModeChange("everyone")}
						>
							🌐 All Followers
						</Button>
						<Button
							size={"xs"}
							borderRadius={"full"}
							colorScheme={storyPrivacy.mode === "hide" ? "red" : "gray"}
							variant={storyPrivacy.mode === "hide" ? "solid" : "outline"}
							onClick={() => handleStoryModeChange("hide")}
						>
							🙈 Hide Story From
						</Button>
						<Button
							size={"xs"}
							borderRadius={"full"}
							colorScheme={storyPrivacy.mode === "only" ? "green" : "gray"}
							variant={storyPrivacy.mode === "only" ? "solid" : "outline"}
							onClick={() => handleStoryModeChange("only")}
						>
							💚 Only Share With
						</Button>
					</Flex>

					{storyPrivacy.mode !== "everyone" && (
						<Box mt={3} p={3} borderRadius={"lg"} bg={"blackAlpha.400"} border={"1px solid"} borderColor={"whiteAlpha.200"}>
							<Text fontSize={"xs"} opacity={0.8} mb={2}>
								{storyPrivacy.mode === "hide"
									? "Select users who will NOT see your stories:"
									: "Select users who CAN see your stories:"}
							</Text>
							<Input
								size={"xs"}
								placeholder='Search followers/following...'
								value={userSearch}
								onChange={(e) => setUserSearch(e.target.value)}
								mb={2.5}
								borderRadius={"full"}
							/>
							{isLoadingUsers ? (
								<Flex justify={"center"} py={4}><Spinner size={"sm"} /></Flex>
							) : filteredUsers.length === 0 ? (
								<Text fontSize={"xs"} color={"gray.400"} textAlign={"center"} py={3}>
									No followers or following users found.
								</Text>
							) : (
								<VStack align={"stretch"} spacing={1.5} maxH={"180px"} overflowY={"auto"}>
									{filteredUsers.map((u) => {
										const isSelected =
											storyPrivacy.mode === "hide"
												? storyPrivacy.hiddenFrom.includes(u.uid)
												: storyPrivacy.onlyShareWith.includes(u.uid);
										return (
											<Flex
												key={u.uid}
												p={1.5}
												borderRadius={"md"}
												align={"center"}
												justify={"space-between"}
												cursor={"pointer"}
												bg={isSelected ? "whiteAlpha.200" : "transparent"}
												_hover={{ bg: "whiteAlpha.100" }}
												onClick={() => toggleStoryUser(u.uid)}
											>
												<Flex align={"center"} gap={2}>
													<Avatar src={u.profilePicURL} size={"xs"} />
													<Box>
														<Text fontSize={"xs"} fontWeight={"bold"}>{u.username}</Text>
														<Text fontSize={"10px"} opacity={0.7}>{u.fullName}</Text>
													</Box>
												</Flex>
												<Checkbox
													isChecked={isSelected}
													colorScheme={storyPrivacy.mode === "hide" ? "red" : "green"}
													pointerEvents={"none"}
												/>
											</Flex>
										);
									})}
								</VStack>
							)}
						</Box>
					)}
				</Box>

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
