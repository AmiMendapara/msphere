import { Avatar, AvatarGroup, Box, Button, Flex, Skeleton, SkeletonCircle, Text } from "@chakra-ui/react";
import { Link } from "react-router-dom";
import useFollowUser from "../../hooks/useFollowUser";
import useAuthStore from "../../store/authStore";
import { timeAgo } from "../../utils/timeAgo";

const PostHeader = ({ post, creatorProfile }) => {
	const authUser = useAuthStore((state) => state.user);
	const { handleFollowUser, isFollowing, isUpdating } = useFollowUser(post.createdBy);
	const collab = post.collaborator;

	return (
		<Flex justifyContent={"space-between"} alignItems={"center"} w={"full"} my={2}>
			<Flex alignItems={"center"} gap={2.5}>
				{creatorProfile ? (
					collab ? (
						<AvatarGroup size='sm' max={2}>
							<Avatar as={Link} to={`/${creatorProfile.username}`} src={creatorProfile.profilePicURL} />
							<Avatar as={Link} to={`/${collab.username}`} src={collab.profilePicURL} />
						</AvatarGroup>
					) : (
						<Link to={`/${creatorProfile.username}`}>
							<Avatar src={creatorProfile.profilePicURL} alt='user profile pic' size={"sm"} />
						</Link>
					)
				) : (
					<SkeletonCircle size='10' />
				)}

				<Flex fontSize={12} fontWeight={"bold"} gap='1.5' alignItems={"center"} flexWrap={"wrap"}>
					{creatorProfile ? (
						collab ? (
							<Flex alignItems={"center"} gap={1}>
								<Link to={`/${creatorProfile.username}`}>{creatorProfile.username}</Link>
								<Text as='span' color={"gray.400"} fontWeight={"normal"}>and</Text>
								<Link to={`/${collab.username}`}>{collab.username}</Link>
							</Flex>
						) : (
							<Link to={`/${creatorProfile.username}`}>{creatorProfile.username}</Link>
						)
					) : (
						<Skeleton w={"100px"} h={"10px"} />
					)}

					<Box color={"gray.500"}>• {timeAgo(post.createdAt)}</Box>
				</Flex>
			</Flex>
			{authUser?.uid !== post.createdBy && (
				<Box cursor={"pointer"}>
					<Button
						size={"xs"}
						bg={"transparent"}
						fontSize={12}
						color={"blue.500"}
						fontWeight={"bold"}
						_hover={{
							color: "white",
						}}
						transition={"0.2s ease-in-out"}
						onClick={handleFollowUser}
						isLoading={isUpdating}
					>
						{isFollowing ? "Unfollow" : "Follow"}
					</Button>
				</Box>
			)}
		</Flex>
	);
};

export default PostHeader;
