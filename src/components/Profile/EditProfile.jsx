import {
	Avatar,
	Box,
	Button,
	Center,
	Flex,
	FormControl,
	FormLabel,
	Heading,
	Input,
	Modal,
	ModalBody,
	ModalCloseButton,
	ModalContent,
	ModalHeader,
	ModalOverlay,
	Stack,
	Switch,
	Text,
} from "@chakra-ui/react";
import { useEffect, useRef, useState } from "react";
import useAuthStore from "../../store/authStore";
import usePreviewImg from "../../hooks/usePreviewImg";
import useEditProfile from "../../hooks/useEditProfile";
import useShowToast from "../../hooks/useShowToast";

const EditProfile = ({ isOpen, onClose }) => {
	const authUser = useAuthStore((state) => state.user);
	const [inputs, setInputs] = useState({
		fullName: "",
		username: "",
		bio: "",
		isPrivate: false,
	});
	const fileRef = useRef(null);
	const { handleImageChange, selectedFile, setSelectedFile } = usePreviewImg();
	const { isUpdating, editProfile } = useEditProfile();
	const showToast = useShowToast();

	useEffect(() => {
		if (authUser && isOpen) {
			setInputs({
				fullName: authUser.fullName || "",
				username: authUser.username || "",
				bio: authUser.bio || "",
				isPrivate: Boolean(authUser.isPrivate),
			});
		}
	}, [authUser, isOpen]);

	const handleEditProfile = async () => {
		try {
			await editProfile(inputs, selectedFile);
			setSelectedFile(null);
			onClose();
		} catch (error) {
			showToast("Error", error.message, "error");
		}
	};

	return (
		<Modal isOpen={isOpen} onClose={onClose}>
			<ModalOverlay />
			<ModalContent bg={"black"} boxShadow={"xl"} border={"1px solid gray"} mx={3}>
				<ModalHeader />
				<ModalCloseButton />
				<ModalBody>
					<Flex bg={"black"}>
						<Stack spacing={4} w={"full"} maxW={"md"} bg={"black"} p={6} my={0}>
							<Heading lineHeight={1.1} fontSize={{ base: "2xl", sm: "3xl" }}>
								Edit Profile
							</Heading>
							<FormControl>
								<Stack direction={["column", "row"]} spacing={6}>
									<Center>
										<Avatar
											size='xl'
											src={selectedFile || authUser.profilePicURL}
											border={"2px solid white "}
										/>
									</Center>
									<Center w='full'>
										<Button w='full' onClick={() => fileRef.current.click()}>
											Edit Profile Picture
										</Button>
									</Center>
									<Input type='file' hidden ref={fileRef} onChange={handleImageChange} />
								</Stack>
							</FormControl>

							<FormControl>
								<FormLabel fontSize={"sm"}>Full Name</FormLabel>
								<Input
									placeholder={"Full Name"}
									size={"sm"}
									type={"text"}
									value={inputs.fullName}
									onChange={(e) => setInputs({ ...inputs, fullName: e.target.value })}
								/>
							</FormControl>

							<FormControl>
								<FormLabel fontSize={"sm"}>Username</FormLabel>
								<Input
									placeholder={"Username"}
									size={"sm"}
									type={"text"}
									value={inputs.username}
									onChange={(e) => setInputs({ ...inputs, username: e.target.value })}
								/>
							</FormControl>

							<FormControl>
								<FormLabel fontSize={"sm"}>Bio</FormLabel>
								<Input
									placeholder={"Bio"}
									size={"sm"}
									type={"text"}
									value={inputs.bio}
									onChange={(e) => setInputs({ ...inputs, bio: e.target.value })}
								/>
							</FormControl>

							<FormControl
								display='flex'
								alignItems='center'
								justifyContent='space-between'
								bg={"whiteAlpha.100"}
								p={3}
								borderRadius={"md"}
							>
								<Box pr={3}>
									<FormLabel mb='0' fontSize={"sm"} fontWeight={"bold"}>
										{inputs.isPrivate ? "Private Account 🔒" : "Public Account 🌐"}
									</FormLabel>
									<Text fontSize={"xs"} color={"gray.400"}>
										{inputs.isPrivate
											? "Only your followers can see your posts and Explore hides your photos."
											: "Anyone on MSphere can see your posts and find them in Explore."}
									</Text>
								</Box>
								<Switch
									colorScheme='blue'
									isChecked={inputs.isPrivate}
									onChange={(e) => setInputs({ ...inputs, isPrivate: e.target.checked })}
								/>
							</FormControl>

							<Stack spacing={6} direction={["column", "row"]}>
								<Button
									bg={"red.400"}
									color={"white"}
									w='full'
									size='sm'
									_hover={{ bg: "red.500" }}
									onClick={onClose}
								>
									Cancel
								</Button>
								<Button
									bg={"blue.400"}
									color={"white"}
									size='sm'
									w='full'
									_hover={{ bg: "blue.500" }}
									onClick={handleEditProfile}
									isLoading={isUpdating}
								>
									Submit
								</Button>
							</Stack>
						</Stack>
					</Flex>
				</ModalBody>
			</ModalContent>
		</Modal>
	);
};

export default EditProfile;
