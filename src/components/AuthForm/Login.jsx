import React, { useState } from "react";
import {
	Input,
	Button,
	Alert,
	AlertIcon,
	Flex,
	Text,
	Modal,
	ModalOverlay,
	ModalContent,
	ModalHeader,
	ModalCloseButton,
	ModalBody,
	ModalFooter,
	useDisclosure,
	InputGroup,
	InputRightElement,
} from "@chakra-ui/react";
import { ViewIcon, ViewOffIcon } from "@chakra-ui/icons";
import { sendPasswordResetEmail } from "firebase/auth";
import { auth } from "../../firebase/firebase";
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
	const [isResetting, setIsResetting] = useState(false);

	const handleOpenReset = () => {
		setResetEmail(inputs.email || "");
		onOpen();
	};

	const handlePasswordReset = async () => {
		if (!resetEmail.trim()) {
			showToast("Error", "Please enter your registered email address", "error");
			return;
		}
		setIsResetting(true);
		try {
			await sendPasswordResetEmail(auth, resetEmail.trim());
			showToast(
				"Reset Link Sent",
				"Password reset link has been sent to your email! Check Inbox or Spam folder.",
				"success"
			);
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
					<Button
						variant={"ghost"}
						size={"xs"}
						onClick={() => setShowPassword(!showPassword)}
						aria-label='Toggle Password Visibility'
					>
						{showPassword ? <ViewOffIcon /> : <ViewIcon />}
					</Button>
				</InputRightElement>
			</InputGroup>

			<Flex w={"full"} justify={"flex-end"}>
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
				Login
			</Button>

			<Modal isOpen={isOpen} onClose={onClose} isCentered size={"sm"}>
				<ModalOverlay />
				<ModalContent bg={"#121212"} color={"white"} border={"1px solid"} borderColor={"whiteAlpha.300"}>
					<ModalHeader fontSize={"md"}>Reset Password</ModalHeader>
					<ModalCloseButton />
					<ModalBody pb={4}>
						<Text fontSize={"xs"} color={"gray.400"} mb={3}>
							Enter your registered email address and we will send you a link to reset your password.
						</Text>
						<Input
							placeholder='Enter your email'
							type='email'
							size={"sm"}
							fontSize={14}
							value={resetEmail}
							onChange={(e) => setResetEmail(e.target.value)}
							onKeyDown={(e) => e.key === "Enter" && handlePasswordReset()}
						/>
					</ModalBody>
					<ModalFooter gap={2}>
						<Button size={"sm"} variant={"ghost"} onClick={onClose}>
							Cancel
						</Button>
						<Button size={"sm"} colorScheme='blue' isLoading={isResetting} onClick={handlePasswordReset}>
							Send Reset Link
						</Button>
					</ModalFooter>
				</ModalContent>
			</Modal>
		</>
	);
};

export default Login;
