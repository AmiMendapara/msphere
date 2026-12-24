import { Avatar, Box, Button, Flex, Spinner, Text, VStack } from "@chakra-ui/react";
import Sidebar from "../../components/Sidebar/Sidebar";
import { useLocation } from "react-router-dom";
import { useAuthState } from "react-firebase-hooks/auth";
import { auth, firestore, registerPushNotifications } from "../../firebase/firebase";
import Navbar from "../../components/Navbar/Navbar";
import { useEffect, useRef, useState } from "react";
import { collection, deleteDoc, doc, onSnapshot, query, updateDoc, where } from "firebase/firestore";
import useAuthStore from "../../store/authStore";
import CallModal from "../../components/Chat/CallModal";

const PageLayout = ({ children }) => {
	const { pathname } = useLocation();
	const [user, loading] = useAuthState(auth);
	const authUser = useAuthStore((state) => state.user);
	const canRenderSidebar = pathname !== "/auth" && user;
	const canRenderNavbar = !user && !loading && pathname !== "/auth";

	const [incomingCall, setIncomingCall] = useState(null);
	const [activeCall, setActiveCall] = useState(null);
	const ringTimerRef = useRef(null);

	// Smooth phone ringtone generator using Web Audio API
	const startRingtone = () => {
		try {
			const AudioCtx = window.AudioContext || window.webkitAudioContext;
			if (!AudioCtx) return;
			const playTone = () => {
				const ctx = new AudioCtx();
				const osc1 = ctx.createOscillator();
				const osc2 = ctx.createOscillator();
				const gain = ctx.createGain();
				osc1.type = "sine";
				osc2.type = "sine";
				osc1.frequency.setValueAtTime(440, ctx.currentTime);
				osc2.frequency.setValueAtTime(480, ctx.currentTime);
				gain.gain.setValueAtTime(0.08, ctx.currentTime);
				gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 1.1);
				osc1.connect(gain);
				osc2.connect(gain);
				gain.connect(ctx.destination);
				osc1.start();
				osc2.start();
				osc1.stop(ctx.currentTime + 1.1);
				osc2.stop(ctx.currentTime + 1.1);
			};
			playTone();
			ringTimerRef.current = setInterval(playTone, 2200);
		} catch (e) {}
	};

	const stopRingtone = () => {
		if (ringTimerRef.current) {
			clearInterval(ringTimerRef.current);
			ringTimerRef.current = null;
		}
	};

	useEffect(() => {
		if (incomingCall && !activeCall && authUser?.notifPrefs?.calls !== false) {
			startRingtone();
		} else {
			stopRingtone();
		}
		return () => stopRingtone();
	}, [incomingCall, activeCall, authUser?.notifPrefs?.calls]);

	useEffect(() => {
		if (!authUser?.uid) return;
		registerPushNotifications(authUser.uid);
		const q = query(
			collection(firestore, "calls"),
			where("receiverId", "==", authUser.uid),
			where("status", "==", "ringing")
		);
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

	const acceptIncomingCall = () => {
		stopRingtone();
		if (!incomingCall) return;
		setActiveCall({
			callId: incomingCall.id,
			callType: incomingCall.callType,
			isCaller: false,
			otherUser: {
				uid: incomingCall.callerId,
				username: incomingCall.callerName,
				profilePicURL: incomingCall.callerPic,
			},
		});
		setIncomingCall(null);
	};

	const declineIncomingCall = async () => {
		stopRingtone();
		if (!incomingCall) return;
		try {
			await updateDoc(doc(firestore, "calls", incomingCall.id), { status: "ended" });
			await deleteDoc(doc(firestore, "calls", incomingCall.id));
		} catch (e) {}
		setIncomingCall(null);
	};

	const checkingUserIsAuth = !user && loading;
	if (checkingUserIsAuth) return <PageLayoutSpinner />;

	return (
		<Flex flexDir={canRenderNavbar ? "column" : "row"}>
			{incomingCall && !activeCall && (
				<Flex
					position={"fixed"}
					top={{ base: "64px", md: "20px" }}
					right={{ base: "12px", md: "20px" }}
					left={{ base: "12px", md: "auto" }}
					zIndex={9999}
					bg={"gray.900"}
					border={"2px solid"}
					borderColor={"green.400"}
					p={4}
					borderRadius={"2xl"}
					align={"center"}
					justify={"space-between"}
					gap={3}
					boxShadow={"2xl"}
				>
					<Flex align={"center"} gap={3}>
						<Avatar src={incomingCall.callerPic} size={"md"} />
						<VStack align={"start"} spacing={0}>
							<Text fontWeight={"bold"} fontSize={"sm"} color={"white"}>
								{incomingCall.callerName}
							</Text>
							<Text fontSize={"xs"} color={"green.300"}>
								Incoming {incomingCall.callType} call...
							</Text>
						</VStack>
					</Flex>
					<Flex gap={2}>
						<Button size={"sm"} colorScheme='green' onClick={acceptIncomingCall}>
							Accept
						</Button>
						<Button size={"sm"} colorScheme='red' onClick={declineIncomingCall}>
							Decline
						</Button>
					</Flex>
				</Flex>
			)}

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

			{canRenderSidebar ? (
				<Box w={{ base: "0px", md: "240px" }}>
					<Sidebar />
				</Box>
			) : null}

			{canRenderNavbar ? <Navbar /> : null}

			<Box
				flex={1}
				w={{ base: "100%", md: "calc(100% - 240px)" }}
				mx={"auto"}
				pt={{ base: canRenderSidebar ? "56px" : 0, md: 0 }}
				pb={{ base: canRenderSidebar ? "64px" : 0, md: 0 }}
			>
				{children}
			</Box>
		</Flex>
	);
};

export default PageLayout;

const PageLayoutSpinner = () => {
	return (
		<Flex flexDir='column' h='100vh' alignItems='center' justifyContent='center'>
			<Spinner size='xl' />
		</Flex>
	);
};
