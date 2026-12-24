import {
	Alert,
	AlertIcon,
	Box,
	Button,
	Flex,
	FormControl,
	FormLabel,
	IconButton,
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
} from "@chakra-ui/react";
import { useState } from "react";
import { AiOutlineEye, AiOutlineEyeInvisible } from "react-icons/ai";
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

	const handleOpenReset = () => {
		setResetEmail(inputs.email || "");
		setResetUsername("");
		setNewPassword("");
		onOpen();
	};

	const handleDirectReset = async () => {
		if (!resetEmail.trim() || !resetUsername.trim() || !newPassword) {
			showToast("Error", "Please fill in email, username, and new password.", "error");
			return;
		}
		if (newPassword.length < 6) {
			showToast("Error", "New password must be at least 6 characters.", "error");
			return;
		}

		setIsResetting(true);
		try {
			const res = await fetch("/api/reset-password", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					email: resetEmail.trim(),
					username: resetUsername.trim(),
					newPassword,
				}),
			});

			const rawText = await res.text();
			let data = {};
			try {
				data = JSON.parse(rawText);
			} catch {
				throw new Error(rawText.slice(0, 140) || "Server returned an invalid response.");
			}

			if (!res.ok) {
				throw new Error(data.error || "Could not update password.");
			}

			showToast("Success", data.message || "Password updated successfully!", "success");
			setInputs((prev) => ({ ...prev, email: resetEmail.trim(), password: "" }));
			onClose();
		} catch (err) {
			showToast("Error", err.message || "Failed to reset password.", "error");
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
					onKeyDown={(e) => {
						if (e.key === "Enter") login(inputs);
					}}
				/>
				<InputRightElement>
					<IconButton
						variant={"ghost"}
						size={"xs"}
						aria-label={showPassword ? "Hide password" : "Show password"}
						icon={showPassword ? <AiOutlineEyeInvisible size={16} /> : <AiOutlineEye size={16} />}
						onClick={() => setShowPassword(!showPassword)}
					/>
				</InputRightElement>
			</InputGroup>

			<Flex w={"full"} justifyContent={"flex-end"}>
				<Text
					fontSize={12}
					color={"blue.400"}
					cursor={"pointer"}
					_hover={{ textDecoration: "underline" }}
					onClick={handleOpenReset}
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
						<Text fontSize={"xs"} color={"gray.400"} mb={4}>
							Verify your account email and username to set a new password immediately.
						</Text>
						<FormControl mb={3}>
							<FormLabel fontSize={"xs"} color={"gray.300"}>Account Email</FormLabel>
							<Input
								placeholder='e.g. a@gmail.com'
								type='email'
								size={"sm"}
								value={resetEmail}
								onChange={(e) => setResetEmail(e.target.value)}
							/>
						</FormControl>
						<FormControl mb={3}>
							<FormLabel fontSize={"xs"} color={"gray.300"}>Username</FormLabel>
							<Input
								placeholder='Enter your exact username'
								size={"sm"}
								value={resetUsername}
								onChange={(e) => setResetUsername(e.target.value)}
							/>
						</FormControl>
						<FormControl>
							<FormLabel fontSize={"xs"} color={"gray.300"}>New Password</FormLabel>
							<InputGroup size={"sm"}>
								<Input
									placeholder='At least 6 characters'
									type={showNewPassword ? "text" : "password"}
									value={newPassword}
									onChange={(e) => setNewPassword(e.target.value)}
									onKeyDown={(e) => {
										if (e.key === "Enter") handleDirectReset();
									}}
								/>
								<InputRightElement>
									<IconButton
										variant={"ghost"}
										size={"xs"}
										aria-label={showNewPassword ? "Hide password" : "Show password"}
										icon={showNewPassword ? <AiOutlineEyeInvisible size={16} /> : <AiOutlineEye size={16} />}
										onClick={() => setShowNewPassword(!showNewPassword)}
									/>
								</InputRightElement>
							</InputGroup>
						</FormControl>
					</ModalBody>
					<ModalFooter gap={2}>
						<Button size={"sm"} variant={"ghost"} onClick={onClose}>
							Cancel
						</Button>
						<Button size={"sm"} colorScheme='blue' isLoading={isResetting} onClick={handleDirectReset}>
							Update Password
						</Button>
					</ModalFooter>
				</ModalContent>
			</Modal>
		</>
	);
};

export default Login;
