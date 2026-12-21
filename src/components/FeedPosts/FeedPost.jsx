import { Badge, Box, Flex, IconButton, Image, Text } from "@chakra-ui/react";
import PostFooter from "./PostFooter";
import PostHeader from "./PostHeader";
import useGetUserProfileById from "../../hooks/useGetUserProfileById";
import { useEffect, useRef, useState } from "react";
import { BsMusicNoteBeamed, BsVolumeMute, BsVolumeUp } from "react-icons/bs";

const FeedPost = ({ post }) => {
	const { userProfile } = useGetUserProfileById(post.createdBy);
	const audioRef = useRef(null);
	const [isPlaying, setIsPlaying] = useState(false);

	useEffect(() => {
		const audio = audioRef.current;
		if (!audio || !post.songURL) return;
		const start = post.songStartSec || 0;
		const loopClip = () => {
			if (audio.currentTime >= start + 15) audio.currentTime = start;
		};
		audio.addEventListener("timeupdate", loopClip);
		return () => audio.removeEventListener("timeupdate", loopClip);
	}, [post.songURL, post.songStartSec]);

	const toggleAudio = () => {
		const audio = audioRef.current;
		if (!audio) return;
		if (isPlaying) {
			audio.pause();
			setIsPlaying(false);
		} else {
			audio.currentTime = post.songStartSec || 0;
			audio.play().then(() => setIsPlaying(true)).catch(() => {});
		}
	};

	return (
		<>
			<PostHeader post={post} creatorProfile={userProfile} />
			{post.songName && (
				<Flex px={2} pb={2} align={"center"} gap={1.5} fontSize={"xs"} color={"blue.300"}>
					<BsMusicNoteBeamed />
					<Text noOfLines={1} fontWeight={"600"}>{post.songName}</Text>
				</Flex>
			)}
			<Box my={2} borderRadius={4} overflow={"hidden"} position={"relative"}>
				{post.songURL && <audio ref={audioRef} src={post.songURL} loop />}
				<Image src={post.imageURL} alt={"FEED POST IMG"} w={"full"} />
				{post.songURL && (
					<IconButton
						icon={isPlaying ? <BsVolumeUp size={16} /> : <BsVolumeMute size={16} />}
						position={"absolute"}
						bottom={3}
						right={3}
						size={"sm"}
						borderRadius={"full"}
						bg={"blackAlpha.700"}
						color={"white"}
						onClick={toggleAudio}
						aria-label='Toggle Song'
					/>
				)}
			</Box>
			<PostFooter post={post} creatorProfile={userProfile} />
		</>
	);
};

export default FeedPost;
