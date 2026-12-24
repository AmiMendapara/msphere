import React, { useEffect, useRef, useState } from 'react';
import {
	Box,
	Button,
	Divider,
	Flex,
	FormControl,
	Grid,
	Image,
	Input,
	Modal,
	ModalBody,
	ModalCloseButton,
	ModalContent,
	ModalHeader,
	ModalOverlay,
	Spinner,
	Text,
	Tooltip,
	useDisclosure,
} from '@chakra-ui/react';
import { SearchLogo } from "../../assets/constants";
import useSearchUser from '../../hooks/useSearchUser';
import SuggestedUser from "../SuggestedUsers/SuggestedUser";
import { collection, getDocs, orderBy, query } from 'firebase/firestore';
import { firestore } from '../../firebase/firebase';
import { BsLayersFill } from 'react-icons/bs';
import { useNavigate } from 'react-router-dom';

const Search = () => {
	const { isOpen, onOpen, onClose } = useDisclosure();
	const searchRef = useRef(null);
	const { user, isLoading, getUserProfile, setUser } = useSearchUser();
	const [explorePosts, setExplorePosts] = useState([]);
	const [isLoadingExplore, setIsLoadingExplore] = useState(false);
	const navigate = useNavigate();

	useEffect(() => {
		if (!isOpen) return;
		const fetchPublicExplorePosts = async () => {
			setIsLoadingExplore(true);
			try {
				const usersSnap = await getDocs(collection(firestore, "users"));
				const usersMap = {};
				usersSnap.forEach((uDoc) => {
					usersMap[uDoc.id] = uDoc.data();
				});

				const postsQ = query(collection(firestore, "posts"), orderBy("createdAt", "desc"));
				const postsSnap = await getDocs(postsQ);
				const publicPosts = [];
				postsSnap.forEach((pDoc) => {
					const pData = pDoc.data();
					const creator = usersMap[pData.createdBy];
					if (creator && !creator.isPrivate) {
						publicPosts.push({
							id: pDoc.id,
							...pData,
							creatorUsername: creator.username,
						});
					}
				});
				setExplorePosts(publicPosts.slice(0, 30));
			} catch (err) {
				console.error("Explore fetch error:", err);
			} finally {
				setIsLoadingExplore(false);
			}
		};

		fetchPublicExplorePosts();
	}, [isOpen]);

	const handleSearchUser = (e) => {
		e.preventDefault();
		getUserProfile(searchRef.current.value);
	};

	return (
		<>
			<Tooltip
				hasArrow
				label={"Search"}
				placement='right'
				ml={1}
				openDelay={500}
				display={{ base: "block", md: "none" }}
			>
				<Flex
					alignItems={"center"}
					gap={4}
					_hover={{ bg: "whiteAlpha.400" }}
					borderRadius={6}
					p={2}
					w={{ base: 10, md: "full" }}
					justifyContent={{ base: "center", md: "flex-start" }}
					onClick={onOpen}
				>
					<SearchLogo />
					<Box display={{ base: "none", md: "block" }}>Search</Box>
				</Flex>
			</Tooltip>
			<Modal isOpen={isOpen} onClose={onClose} motionPreset='slideInLeft' size={"lg"}>
				<ModalOverlay />
				<ModalContent bg={"black"} border={"1px solid gray"} maxW={"540px"} mx={2}>
					<ModalHeader fontSize={"md"}>Search & Explore</ModalHeader>
					<ModalCloseButton />
					<ModalBody pb={6}>
						<form onSubmit={handleSearchUser}>
							<FormControl>
								<Flex gap={2}>
									<Input placeholder='Search username...' ref={searchRef} size={"sm"} />
									<Button type='submit' size={"sm"} colorScheme='blue' isLoading={isLoading}>
										Search
									</Button>
								</Flex>
							</FormControl>
						</form>
						{user && (
							<Box mt={4}>
								<SuggestedUser user={user} setUser={setUser} />
							</Box>
						)}

						<Divider my={4} borderColor={"whiteAlpha.300"} />
						<Text fontSize={"xs"} fontWeight={"bold"} color={"gray.400"} mb={2.5} letterSpacing={"wider"}>
							EXPLORE PUBLIC POSTS
						</Text>

						{isLoadingExplore ? (
							<Flex justify={"center"} py={8}>
								<Spinner size={"md"} />
							</Flex>
						) : explorePosts.length === 0 ? (
							<Text fontSize={"xs"} color={"gray.500"} textAlign={"center"} py={6}>
								No public posts to explore yet.
							</Text>
						) : (
							<Grid templateColumns={"repeat(3, 1fr)"} gap={1}>
								{explorePosts.map((post) => {
									const thumb = Array.isArray(post.imageURLs) && post.imageURLs.length > 0 ? post.imageURLs[0] : post.imageURL;
									const isMulti = Array.isArray(post.imageURLs) && post.imageURLs.length > 1;
									return (
										<Box
											key={post.id}
											position={"relative"}
											aspectRatio={1}
											cursor={"pointer"}
											overflow={"hidden"}
											bg={"gray.900"}
											onClick={() => {
												onClose();
												navigate(`/${post.creatorUsername}`);
											}}
										>
											<Image src={thumb} w={"100%"} h={"100%"} objectFit={"cover"} _hover={{ opacity: 0.8 }} />
											{isMulti && (
												<Box position={"absolute"} top={1.5} right={1.5} color={"white"} filter={"drop-shadow(0 1px 2px black)"}>
													<BsLayersFill size={13} />
												</Box>
											)}
										</Box>
									);
								})}
							</Grid>
						)}
					</ModalBody>
				</ModalContent>
			</Modal>
		</>
	);
};

export default Search;
