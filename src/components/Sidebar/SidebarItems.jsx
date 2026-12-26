import { Box, Flex } from "@chakra-ui/react";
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
			<CreatePost />
			<ProfileLink />
			<Flex
				as={RouterLink}
				to='/settings'
				alignItems={"center"}
				gap={4}
				_hover={{ bg: "whiteAlpha.400" }}
				borderRadius={6}
				p={2}
				w={"full"}
				justifyContent={"flex-start"}
			>
				<BsGear size={24} />
				<Box>Settings</Box>
			</Flex>
		</>
	);
};

export default SidebarItems;
