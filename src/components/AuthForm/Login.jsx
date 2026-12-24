import { useState } from "react";
import {
	Alert,
	AlertIcon,
	Button,
	FormControl,
	FormLabel,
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
		if (!resetEmail.trim() || !newPassword) {
			showToast("Error", "Please enter your Email and New Password.", "error");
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
				throw new Error("Server error while resetting password. Please try again.");
			}

			if (!res.ok) {
				throw new Error(data.error || "Failed to reset password.");
			}

			showToast("Success", "Password updated! You can now log in with your new password.", "success");
			setInputs((prev) => ({ ...prev, email: resetEmail.trim(), password: "" }));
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
					onKeyDown={(e) => {
						if (e.key === "Enter") login(inputs);
					}}
				/>
				<InputRightElement h='full'>
					<Button variant={"ghost"} size={"xs"} onClick={() => setShowPassword(!showPassword)}>
						{showPassword ? <ViewIcon /> : <ViewOffIcon />}
					</Button>
				</InputRightElement>
			</InputGroup>

			<Text
				fontSize={12}
				color={"blue.400"}
				alignSelf={"flex-end"}
				cursor={"pointer"}
				_hover={{ textDecoration: "underline" }}
				onClick={handleOpenResetModal}
			>
				Forgot password?
			</Text>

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
				<ModalContent bg={"#121212"} color={"white"} border={"1px solid"} borderColor={"whiteAlpha.300"} borderRadius={"xl"}>
					<ModalHeader fontSize={"md"}>Reset Password</ModalHeader>
					<ModalCloseButton />
					<ModalBody pb={4}>
						<Text fontSize={"xs"} color={"gray.400"} mb={4}>
							Enter your account email and new password to update it immediately.
						</Text>
						<FormControl mb={3} isRequired>
							<FormLabel fontSize={"xs"} color={"gray.300"}>Account Email</FormLabel>
							<Input
								placeholder='e.g. a@gmail.com'
								fontSize={14}
								size={"sm"}
								type='email'
								value={resetEmail}
								onChange={(e) => setResetEmail(e.target.value)}
							/>
						</FormControl>
						<FormControl mb={3}>
							<FormLabel fontSize={"xs"} color={"gray.300"}>Username (Optional)</FormLabel>
							<Input
								placeholder='Leave blank if forgotten'
								fontSize={14}
								size={"sm"}
								value={resetUsername}
								onChange={(e) => setResetUsername(e.target.value)}
							/>
						</FormControl>
						<FormControl isRequired>
							<FormLabel fontSize={"xs"} color={"gray.300"}>New Password</FormLabel>
							<InputGroup size={"sm"}>
								<Input
									placeholder='Min 6 characters'
									fontSize={14}
									type={showNewPassword ? "text" : "password"}
									value={newPassword}
									onChange={(e) => setNewPassword(e.target.value)}
								/>
								<InputRightElement h='full'>
									<Button variant={"ghost"} size={"xs"} onClick={() => setShowNewPassword(!showNewPassword)}>
										{showNewPassword ? <ViewIcon /> : <ViewOffIcon />}
									</Button>
								</InputRightElement>
							</InputGroup>
						</FormControl>
					</ModalBody>
					<ModalFooter gap={2}>
						<Button size={"sm"} variant={"ghost"} onClick={onClose}>
							Cancel
						</Button>
						<Button size={"sm"} colorScheme='blue' isLoading={isResetting} onClick={handleDirectPasswordReset}>
							Update Password
						</Button>
					</ModalFooter>
				</ModalContent>
			</Modal>
		</>
	);
};

export default Login;
