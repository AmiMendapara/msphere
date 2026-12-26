import { Box, Flex, Tooltip } from "@chakra-ui/react";
import { Link as RouterLink } from "react-router-dom";
import { BsGear } from "react-icons/bs";
import CreatePost from "./CreatePost";
import Home from "./Home";
import MessagesLink from "./MessagesLink";
import Notifications from "./Notifications";
import ProfileLink from "./ProfileLink";
import ReelsLink from "./ReelsLink";
import Search from "./Search";

const SidebarItems = () => {
	return (
		<>
			<Home />
			<Search />
			<ReelsLink />
			<MessagesLink />
			<Notifications />
			<Flex
	as={RouterLink}
	to='/settings'
	alignItems={"center"}
	justifyContent={"center"}
	p={2}
	borderRadius={6}
	_hover={{ bg: "whiteAlpha.200" }}
	cursor={"pointer"}
	title='Settings'
>
	<BsGear size={21} />
</Flex>

			<CreatePost />
			<ProfileLink />
			<Tooltip hasArrow label={"Settings"} placement='right' ml={1} openDelay={500} display={{ base: "block", md: "none" }}>
				<Flex
					as={RouterLink}
					to='/settings'
					alignItems={"center"}
					gap={4}
					_hover={{ bg: "whiteAlpha.400" }}
					borderRadius={6}
					p={2}
					w={{ base: 10, md: "full" }}
					justifyContent={{ base: "center", md: "flex-start" }}
				>
					<BsGear size={24} />
					<Box display={{ base: "none", md: "block" }}>Settings</Box>
				</Flex>
			</Tooltip>
		</>
	);
};

export default SidebarItems;
