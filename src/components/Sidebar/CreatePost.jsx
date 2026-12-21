import {
	Box,
	Button,
	CloseButton,
	Flex,
	Image,
	Input,
	Modal,
	ModalBody,
	ModalCloseButton,
	ModalContent,
	ModalFooter,
	ModalHeader,
	ModalOverlay,
	Textarea,
	Tooltip,
	useDisclosure,
	Text,
	VStack
} from "@chakra-ui/react";
import { CreatePostLogo } from "../../assets/constants";
import { BsFillImageFill } from "react-icons/bs";
import { useRef, useState } from "react";
import usePreviewImg from "../../hooks/usePreviewImg";
import useShowToast from "../../hooks/useShowToast";
import useAuthStore from "../../store/authStore";
import usePostStore from "../../store/postStore";
import useUserProfileStore from "../../store/userProfileStore";
import { useLocation } from "react-router-dom";
import { addDoc, arrayUnion, collection, doc, updateDoc } from "firebase/firestore";
import { firestore } from "../../firebase/firebase";
import { BsMusicNoteBeamed } from "react-icons/bs";


const compressImage = (dataUrl, maxWidth = 800) => {
  return new Promise((resolve) => {
    const img = new window.Image();
    img.src = dataUrl;
    img.onload = () => {
      const canvas = document.createElement("canvas");
      const scale = Math.min(1, maxWidth / img.width);
      canvas.width = img.width * scale;
      canvas.height = img.height * scale;
      const ctx = canvas.getContext("2d");
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL("image/jpeg", 0.7));
    };
  });
};

const CreatePost = () => {
	const { isOpen, onOpen, onClose } = useDisclosure();
	const [caption, setCaption] = useState("");
		const [songQuery, setSongQuery] = useState("");
	const [songResults, setSongResults] = useState([]);
	const [selectedSong, setSelectedSong] = useState(null);
	const [songStartSec, setSongStartSec] = useState(0);
	const [isSearchingSong, setIsSearchingSong] = useState(false);

	const handleSearchPostSongs = async () => {
		if (!songQuery.trim()) return;
		setIsSearchingSong(true);
		try {
			const baseUrl = ["https://itunes", "apple", "com/search"].join(".");
			const res = await fetch(`${baseUrl}?term=${encodeURIComponent(songQuery)}&media=music&limit=5`);
			const data = await res.json();
			setSongResults(data.results || []);
		} catch (e) {} finally { setIsSearchingSong(false); }
	};

	const imageRef = useRef(null);
	const { handleImageChange, selectedFile, setSelectedFile } = usePreviewImg();
	const showToast = useShowToast();
	const { isLoading, handleCreatePost } = useCreatePost();

	const handlePostCreation = async () => {
		try {
			await handleCreatePost(selectedFile, caption);
			onClose();
			setCaption("");
			setSelectedFile(null);
			setSelectedSong(null);
setSongQuery("");

		} catch (error) {
			showToast("Error", error.message, "error");
		}
	};

	return (
		<>
			<Tooltip
				hasArrow
				label={"Create"}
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
					<CreatePostLogo />
					<Box display={{ base: "none", md: "block" }}>Create</Box>
				</Flex>
			</Tooltip>

			<Modal isOpen={isOpen} onClose={onClose} size='xl'>
				<ModalOverlay />

				<ModalContent bg={"black"} border={"1px solid gray"}>
					<ModalHeader>Create Post</ModalHeader>
					<ModalCloseButton />
					<ModalBody pb={6}>
						<Textarea
						
							placeholder='Post caption...'
							value={caption}
							onChange={(e) => setCaption(e.target.value)}
						/>
						<Box mt={3} p={2.5} bg={"whiteAlpha.100"} borderRadius={"md"}>
    <Flex align={"center"} justify={"space-between"} mb={2}>
        <Flex align={"center"} gap={1.5} color={"blue.300"} fontSize={"xs"} fontWeight={"bold"}>
            <BsMusicNoteBeamed />
            <Text noOfLines={1}>{selectedSong ? selectedSong.name : "Add Music to Post"}</Text>
        </Flex>
        {selectedSong && <Button size={"xs"} colorScheme='red' variant='ghost' onClick={() => setSelectedSong(null)}>Remove</Button>}
    </Flex>
    {!selectedSong ? (
        <>
            <Flex gap={2}>
                <Input size={"xs"} placeholder='Search song for post...' value={songQuery} onChange={(e) => setSongQuery(e.target.value)} onKeyDown={(e) => e.key === "Enter" && handleSearchPostSongs()} bg={"blackAlpha.500"} border={"none"} />
                <Button size={"xs"} colorScheme='blue' onClick={handleSearchPostSongs} isLoading={isSearchingSong}>Search</Button>
            </Flex>
            {songResults.length > 0 && (
                <VStack align={"stretch"} spacing={1} mt={2} maxH={"90px"} overflowY={"auto"}>
                    {songResults.map((t) => (
                        <Flex key={t.trackId} p={1.5} bg={"blackAlpha.600"} borderRadius={"md"} cursor={"pointer"} align={"center"} gap={2} onClick={() => { setSelectedSong({ url: t.previewUrl, name: `${t.trackName} - ${t.artistName}` }); setSongStartSec(0); setSongResults([]); }}>
                            <Image src={t.artworkUrl60} boxSize={"24px"} borderRadius={"sm"} />
                            <Text fontSize={"xs"} noOfLines={1}>{t.trackName} - {t.artistName}</Text>
                        </Flex>
                    ))}
                </VStack>
            )}
        </>
    ) : (
        <Flex align={"center"} gap={2}>
            <Text fontSize={"11px"} color={"gray.300"}>Start: {songStartSec}s</Text>
            <Input type='range' min={0} max={25} value={songStartSec} onChange={(e) => setSongStartSec(Number(e.target.value))} size='xs' />
        </Flex>
    )}
</Box>


						<Input type='file' hidden ref={imageRef} onChange={handleImageChange} />

						<BsFillImageFill
							onClick={() => imageRef.current.click()}
							style={{ marginTop: "15px", marginLeft: "5px", cursor: "pointer" }}
							size={16}
						/>
						{selectedFile && (
							<Flex mt={5} w={"full"} position={"relative"} justifyContent={"center"}>
								<Image src={selectedFile} alt='Selected img' />
								<CloseButton
									position={"absolute"}
									top={2}
									right={2}
									onClick={() => {
										setSelectedFile(null);
									}}
								/>
							</Flex>
						)}
					</ModalBody>

					<ModalFooter>
						<Button mr={3} onClick={handlePostCreation} isLoading={isLoading}>
							Post
						</Button>
					</ModalFooter>
				</ModalContent>
			</Modal>
		</>
	);
};

export default CreatePost;

function useCreatePost() {
  const showToast = useShowToast();
  const [isLoading, setIsLoading] = useState(false);
  const authUser = useAuthStore((state) => state.user);
  const createPost = usePostStore((state) => state.createPost);
  const addPost = useUserProfileStore((state) => state.addPost);
  const userProfile = useUserProfileStore((state) => state.userProfile);
  const { pathname } = useLocation();

  const handleCreatePost = async (selectedFile, caption) => {
    if (!authUser) {
      showToast("Error", "User is not authenticated", "error");
      return;
    }

    if (isLoading) return;
    if (!selectedFile) {
      showToast("Error", "Please select an image", "error");
      return;
    }

    setIsLoading(true);
    try {
      const compressedImageURL = await compressImage(selectedFile, 800);

      const newPost = {
        caption: caption,
					songURL: selectedSong?.url || "",
			songName: selectedSong?.name || "",
			songStartSec,

        likes: [],
        comments: [],
        createdAt: Date.now(),
        createdBy: authUser.uid,
        imageURL: compressedImageURL,
      };

      const postDocRef = await addDoc(collection(firestore, "posts"), newPost);
      const userDocRef = doc(firestore, "users", authUser.uid);

      await updateDoc(userDocRef, { posts: arrayUnion(postDocRef.id) });

      if (userProfile && userProfile.uid === authUser.uid) {
        createPost({ ...newPost, id: postDocRef.id });
      }

      if (pathname !== "/" && userProfile && userProfile.uid === authUser.uid) {
        addPost({ ...newPost, id: postDocRef.id });
      }

      showToast("Success", "Post created successfully", "success");
    } catch (error) {
      showToast("Error", error.message, "error");
    } finally {
      setIsLoading(false);
    }
  };

  return { isLoading, handleCreatePost };
}
