import {
	Alert,
	AlertIcon,
	Box,
	Button,
	Flex,
	Input,
	InputGroup,
	InputRightElement,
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
import { useState } from "react";
import { ViewIcon, ViewOffIcon } from "@chakra-ui/icons";
import useLogin from "../../hooks/useLogin";
import useShowToast from "../../hooks/useShowToast";

const Login = () => {
	const [inputs, setInputs] = useState({
		email: "",
		password: "",
	});
	const [showPassword, setShowPassword] = useState(false);
	const { loading, error, login } = useLogin();
	const showToast = useShowToast();

	const { isOpen, onOpen, onClose } = useDisclosure();
	const [resetEmail, setResetEmail] = useState("");
	const [resetUsername, setResetUsername] = useState("");
	const [newPassword, setNewPassword] = useState("");
	const [showNewPassword, setShowNewPassword] = useState(false);
	const [isResetting, setIsResetting] = useState(false);

	const handleOpenResetModal = () => {
		setResetEmail(inputs.email || "");
		setResetUsername("");
		setNewPassword("");
		onOpen();
	};

	const handleDirectPasswordReset = async () => {
		if (!resetEmail.trim() || !resetUsername.trim() || !newPassword) {
			showToast("Error", "Please enter email, username, and new password", "error");
			return;
		}
		if (newPassword.length < 6) {
			showToast("Error", "New password must be at least 6 characters", "error");
			return;
		}

		setIsResetting(true);
		try {
			const response = await fetch("/api/reset-password", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					email: resetEmail.trim(),
					username: resetUsername.trim(),
					newPassword,
				}),
			});

			const data = await response.json();
			if (!response.ok) {
				throw new Error(data.error || "Failed to update password");
			}

			showToast("Success", "Password updated! You can now log in with your new password.", "success");
			setInputs({ email: resetEmail.trim(), password: newPassword });
			onClose();
		} catch (err) {
			showToast("Error", err.message, "error");
		} finally {
			setIsResetting(false);
		}
	};

	return (
		<>
			<Input
				placeholder='Email'
				fontSize={14}
				type='email'
				size={"sm"}
				value={inputs.email}
				onChange={(e) => setInputs({ ...inputs, email: e.target.value })}
			/>
			<InputGroup size={"sm"}>
				<Input
					placeholder='Password'
					fontSize={14}
					type={showPassword ? "text" : "password"}
					value={inputs.password}
					onChange={(e) => setInputs({ ...inputs, password: e.target.value })}
					onKeyDown={(e) => e.key === "Enter" && login(inputs)}
				/>
				<InputRightElement h={"full"}>
					<Button variant={"ghost"} size={"sm"} onClick={() => setShowPassword(!showPassword)}>
						{showPassword ? <ViewIcon /> : <ViewOffIcon />}
					</Button>
				</InputRightElement>
			</InputGroup>

			<Flex w={"full"} justifyContent={"flex-end"}>
				<Text
					fontSize={12}
					color={"blue.400"}
					cursor={"pointer"}
					_hover={{ textDecoration: "underline" }}
					onClick={handleOpenResetModal}
				>
					Forgot password?
				</Text>
			</Flex>

			{error && (
				<Alert status='error' fontSize={13} p={2} borderRadius={4}>
					<AlertIcon fontSize={12} />
					{error.message}
				</Alert>
			)}

			<Button
				w={"full"}
				colorScheme='blue'
				size={"sm"}
				fontSize={14}
				isLoading={loading}
				onClick={() => login(inputs)}
			>
				Log in
			</Button>

			<Modal isOpen={isOpen} onClose={onClose} isCentered size={"sm"}>
				<ModalOverlay bg={"blackAlpha.800"} />
				<ModalContent bg={"#121212"} color={"white"} border={"1px solid"} borderColor={"whiteAlpha.300"}>
					<ModalHeader fontSize={"md"}>Reset Password</ModalHeader>
					<ModalCloseButton />
					<ModalBody>
						<VStack spacing={3} align={"stretch"}>
							<Text fontSize={"xs"} color={"gray.400"}>
								Verify your account email and username to set a new password immediately.
							</Text>
							<Box>
								<Text fontSize={"xs"} mb={1} color={"gray.300"}>Account Email</Text>
								<Input
									placeholder='e.g. a@gmail.com'
									size={"sm"}
									type='email'
									value={resetEmail}
									onChange={(e) => setResetEmail(e.target.value)}
								/>
							</Box>
							<Box>
								<Text fontSize={"xs"} mb={1} color={"gray.300"}>Username</Text>
								<Input
									placeholder='Enter your exact username'
									size={"sm"}
									value={resetUsername}
									onChange={(e) => setResetUsername(e.target.value)}
								/>
							</Box>
							<Box>
								<Text fontSize={"xs"} mb={1} color={"gray.300"}>New Password</Text>
								<InputGroup size={"sm"}>
									<Input
										placeholder='Min 6 characters'
										type={showNewPassword ? "text" : "password"}
										value={newPassword}
										onChange={(e) => setNewPassword(e.target.value)}
										onKeyDown={(e) => e.key === "Enter" && handleDirectPasswordReset()}
									/>
									<InputRightElement h={"full"}>
										<Button variant={"ghost"} size={"xs"} onClick={() => setShowNewPassword(!showNewPassword)}>
											{showNewPassword ? <ViewIcon /> : <ViewOffIcon />}
										</Button>
									</InputRightElement>
								</InputGroup>
							</Box>
						</VStack>
					</ModalBody>
					<ModalFooter>
						<Button size={"sm"} variant='ghost' mr={2} onClick={onClose}>
							Cancel
						</Button>
						<Button
							size={"sm"}
							colorScheme='blue'
							isLoading={isResetting}
							onClick={handleDirectPasswordReset}
						>
							Update Password
						</Button>
					</ModalFooter>
				</ModalContent>
			</Modal>
		</>
	);
};

export default Login;
