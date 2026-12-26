import { Box, Button, Flex, Link, Tooltip } from '@chakra-ui/react';
import React from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { InstagramLogo, InstagramMobileLogo } from '../../assets/constants';
import { BiLogOut } from 'react-icons/bi';
import { BsGear } from 'react-icons/bs';
import useLogout from '../../hooks/useLogout';
import SidebarItems from './SidebarItems';
import Home from './Home';
import ReelsLink from './ReelsLink';
import MessagesLink from './MessagesLink';
import Search from './Search';
import ProfileLink from './ProfileLink';
import CreatePost from './CreatePost';
import Notifications from './Notifications';

const Sidebar = () => {
	const { handleLogout, isLoggingOut } = useLogout();

	return (
		<>
			{/* DESKTOP SIDEBAR (md and up) */}
			<Box
				display={{ base: "none", md: "block" }}
				height={"100vh"}
				borderRight={"1px solid"}
				borderColor={"whiteAlpha.300"}
				py={8}
				position={"sticky"}
				top={0}
				left={0}
				px={4}
			>
				<Flex direction={"column"} gap={10} w={"full"} height={"full"}>
					<Link to={"/"} as={RouterLink} pl={2} cursor="pointer">
						<InstagramLogo />
					</Link>
					<Flex direction={"column"} gap={5} cursor={"pointer"}>
						<SidebarItems />
					</Flex>
					{/* LOGOUT */}
					<Tooltip
						hasArrow
						label={"Logout"}
						placement='right'
						ml={1}
						openDelay={500}
						display={{ base: 'block', md: 'none' }}
					>
						<Flex
							onClick={handleLogout}
							alignItems={"center"}
							gap={4}
							_hover={{ bg: "whiteAlpha.400" }}
							borderRadius={6}
							p={2}
							w={"full"}
							mt={"auto"}
							justifyContent={"flex-start"}
							cursor={"pointer"}
						>
							<BiLogOut size={25} />
							<Button
								variant={"ghost"}
								_hover={{ bg: "transparent" }}
								isLoading={isLoggingOut}
							>
								Logout
							</Button>
						</Flex>
					</Tooltip>
				</Flex>
			</Box>

			{/* MOBILE TOP BAR (Logo + Create + Notifications + Settings + Logout) */}
			<Flex
				display={{ base: "flex", md: "none" }}
				position={"fixed"}
				top={0}
				left={0}
				right={0}
				h={"54px"}
				bg={"black"}
				borderBottom={"1px solid"}
				borderColor={"whiteAlpha.300"}
				px={3}
				alignItems={"center"}
				justifyContent={"space-between"}
				zIndex={1000}
			>
				<Link to={"/"} as={RouterLink} display={"flex"} alignItems={"center"} gap={2} cursor="pointer">
					<InstagramMobileLogo />
					<Box fontWeight={"bold"} fontSize={"lg"} letterSpacing={"tight"}>
						MSphere
					</Box>
				</Link>
				<Flex alignItems={"center"} gap={0.5}>
					<CreatePost />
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
						title="Settings"
					>
						<BsGear size={21} />
					</Flex>
					<Flex
						onClick={handleLogout}
						alignItems={"center"}
						justifyContent={"center"}
						p={2}
						borderRadius={6}
						_hover={{ bg: "whiteAlpha.200" }}
						cursor={"pointer"}
						title="Logout"
					>
						<BiLogOut size={22} />
					</Flex>
				</Flex>
			</Flex>

			{/* MOBILE BOTTOM NAVIGATION BAR */}
			<Flex
				display={{ base: "flex", md: "none" }}
				position={"fixed"}
				bottom={0}
				left={0}
				right={0}
				h={"56px"}
				bg={"black"}
				borderTop={"1px solid"}
				borderColor={"whiteAlpha.300"}
				px={2}
				alignItems={"center"}
				justifyContent={"space-around"}
				zIndex={1000}
			>
				<Home />
				<ReelsLink />
				<MessagesLink />
				<Search />
				<ProfileLink />
			</Flex>
		</>
	);
};

export default Sidebar;
