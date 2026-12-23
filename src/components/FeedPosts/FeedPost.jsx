import { Badge, Box, Flex, IconButton, Image, Text } from "@chakra-ui/react";
import PostFooter from "./PostFooter";
import PostHeader from "./PostHeader";
import useGetUserProfileById from "../../hooks/useGetUserProfileById";
import { useEffect, useRef, useState } from "react";
import { BsChevronLeft, BsChevronRight, BsMusicNoteBeamed, BsPersonFill, BsVolumeMute, BsVolumeUp } from "react-icons/bs";
import { Link } from "react-router-dom";

const FeedPost = ({ post }) => {
	const { userProfile } = useGetUserProfileById(post.createdBy);
	const audioRef = useRef(null);
	const containerRef = useRef(null);
	const [isPlaying, setIsPlaying] = useState(false);

	const images = post.imageURLs?.length > 0 ? post.imageURLs : post.imageURL ? [post.imageURL] : [];
	const [slideIdx, setSlideIdx] = useState(0);
	const [showTags, setShowTags] = useState(false);
	const touchStartX = useRef(null);

	const currentSlideTags = Array.isArray(post.tags) ? post.tags.filter((t) => (t.slideIdx || 0) === slideIdx) : [];

	useEffect(() => {
		const audio = audioRef.current;
		if (!audio || !post.songURL) return;
		const start = post.songStartSec || 0;
		const loopClip = () => {
			if (audio.currentTime >= start + 15) {
				audio.currentTime = start;
			}
		};
		audio.addEventListener("timeupdate", loopClip);
		return () => audio.removeEventListener("timeupdate", loopClip);
	}, [post.songURL, post.songStartSec]);

	useEffect(() => {
		const el = containerRef.current;
		const audio = audioRef.current;
		if (!el || !audio || !post.songURL) return;

		const observer = new IntersectionObserver(
			([entry]) => {
				if (entry.isIntersecting) {
					audio.currentTime = post.songStartSec || 0;
					audio.play().then(() => setIsPlaying(true)).catch(() => setIsPlaying(false));
				} else {
					audio.pause();
					setIsPlaying(false);
				}
			},
			{ threshold: 0.6 }
		);

		observer.observe(el);
		return () => {
			observer.disconnect();
			audio.pause();
		};
	}, [post.songURL, post.songStartSec]);

	const toggleAudio = (e) => {
		e.stopPropagation();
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

	const handleTouchStart = (e) => {
		touchStartX.current = e.touches[0].clientX;
	};

	const handleTouchEnd = (e) => {
		if (touchStartX.current === null || images.length <= 1) return;
		const diff = touchStartX.current - e.changedTouches[0].clientX;
		if (diff > 40 && slideIdx < images.length - 1) {
			setSlideIdx((p) => p + 1);
		} else if (diff < -40 && slideIdx > 0) {
			setSlideIdx((p) => p - 1);
		}
		touchStartX.current = null;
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
			<Box
				ref={containerRef}
				my={2}
				borderRadius={4}
				overflow={"hidden"}
				position={"relative"}
				onTouchStart={handleTouchStart}
				onTouchEnd={handleTouchEnd}
				onClick={() => currentSlideTags.length > 0 && setShowTags((prev) => !prev)}
			>
				{post.songURL && <audio ref={audioRef} src={post.songURL} loop preload='auto' />}

				<Image src={images[slideIdx] || post.imageURL} alt={"FEED POST IMG"} w={"full"} userSelect={"none"} />

				{showTags && currentSlideTags.map((tag) => (
					<Box
						key={tag.uid}
						as={Link}
						to={`/${tag.username}`}
						onClick={(e) => e.stopPropagation()}
						position={"absolute"}
						left={`${tag.x}%`}
						top={`${tag.y}%`}
						transform={"translate(-50%, -50%)"}
						bg={"blackAlpha.850"}
						color={"white"}
						border={"1px solid"}
						borderColor={"whiteAlpha.400"}
						px={2.5}
						py={1}
						borderRadius={"md"}
						fontSize={"xs"}
						fontWeight={"bold"}
						boxShadow={"lg"}
						zIndex={5}
						_hover={{ bg: "pink.600" }}
					>
						@{tag.username}
					</Box>
				))}

				{currentSlideTags.length > 0 && (
					<IconButton
						icon={<BsPersonFill size={14} />}
						position={"absolute"}
						bottom={3}
						left={3}
						size={"xs"}
						borderRadius={"full"}
						bg={showTags ? "pink.500" : "blackAlpha.800"}
						color={"white"}
						_hover={{ bg: "pink.600" }}
						onClick={(e) => {
							e.stopPropagation();
							setShowTags((prev) => !prev);
						}}
						aria-label='Show tagged people'
						zIndex={4}
					/>
				)}

				{images.length > 1 && (
					<>
						<Badge
							position={"absolute"}
							top={3}
							right={3}
							bg={"blackAlpha.700"}
							color={"white"}
							borderRadius={"full"}
							px={2.5}
							py={0.5}
							fontSize={"11px"}
							zIndex={3}
						>
							{slideIdx + 1}/{images.length}
						</Badge>

						{slideIdx > 0 && (
							<IconButton
								icon={<BsChevronLeft />}
								size={"xs"}
								borderRadius={"full"}
								position={"absolute"}
								left={2}
								top={"50%"}
								transform={"translateY(-50%)"}
								bg={"blackAlpha.700"}
								color={"white"}
								_hover={{ bg: "blackAlpha.800" }}
								onClick={(e) => {
									e.stopPropagation();
									setSlideIdx((p) => p - 1);
								}}
								aria-label='Previous photo'
								zIndex={3}
							/>
						)}

						{slideIdx < images.length - 1 && (
							<IconButton
								icon={<BsChevronRight />}
								size={"xs"}
								borderRadius={"full"}
								position={"absolute"}
								right={2}
								top={"50%"}
								transform={"translateY(-50%)"}
								bg={"blackAlpha.700"}
								color={"white"}
								_hover={{ bg: "blackAlpha.800" }}
								onClick={(e) => {
									e.stopPropagation();
									setSlideIdx((p) => p + 1);
								}}
								aria-label='Next photo'
								zIndex={3}
							/>
						)}

						<Flex
							position={"absolute"}
							bottom={3}
							left={"50%"}
							transform={"translateX(-50%)"}
							gap={1.5}
							bg={"blackAlpha.600"}
							px={2.5}
							py={1}
							borderRadius={"full"}
							zIndex={3}
							onClick={(e) => e.stopPropagation()}
						>
							{images.map((_, idx) => (
								<Box
									key={idx}
									w={slideIdx === idx ? "7px" : "5px"}
									h={slideIdx === idx ? "7px" : "5px"}
									borderRadius={"full"}
									bg={slideIdx === idx ? "blue.400" : "whiteAlpha.700"}
									cursor={"pointer"}
									onClick={() => setSlideIdx(idx)}
								/>
							))}
						</Flex>
					</>
				)}

				{post.songURL && (
					<IconButton
						icon={isPlaying ? <BsVolumeUp size={16} /> : <BsVolumeMute size={16} />}
						position={"absolute"}
						bottom={3}
						right={3}
						size={"sm"}
						borderRadius={"full"}
						bg={"blackAlpha.800"}
						color={"white"}
						_hover={{ bg: "black" }}
						onClick={toggleAudio}
						aria-label='Toggle Song'
						zIndex={4}
					/>
				)}
			</Box>
			<PostFooter post={post} creatorProfile={userProfile} />
		</>
	);
};

export default FeedPost;
