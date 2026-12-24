import { Box, Flex, Spinner } from '@chakra-ui/react';
import Sidebar from '../../components/Sidebar/Sidebar';
import { useLocation } from 'react-router-dom';
import { useAuthState } from 'react-firebase-hooks/auth';
import { auth } from '../../firebase/firebase';
import Navbar from '../../components/Navbar/Navbar';

const PageLayout = ({ children }) => {
	const { pathname } = useLocation();
	const [user, loading] = useAuthState(auth);
	const canRenderSidebar = pathname !== "/auth" && user;
	const canRenderNavbar = !user && !loading && pathname !== "/auth";
	const checkingUserISAuth = !user && loading;

	if (checkingUserISAuth) return <PageLayoutSpinner />;

	return (
		<Flex flexDir={canRenderNavbar ? "column" : "row"} w={"full"}>
			{/* Sidebar on desktop, Top/Bottom bar on mobile */}
			{canRenderSidebar ? (
				<Box w={{ base: "0px", md: "240px" }}>
					<Sidebar />
				</Box>
			) : null}

			{/* Navbar for logged-out users */}
			{canRenderNavbar ? <Navbar /> : null}

			{/* Main page content */}
			<Box
				flex={1}
				w={{ base: "100%", md: canRenderSidebar ? "calc(100% - 240px)" : "100%" }}
				pt={{ base: canRenderSidebar ? "56px" : 0, md: 0 }}
				pb={{ base: canRenderSidebar ? "64px" : 0, md: 0 }}
				mx={"auto"}
			>
				{children}
			</Box>
		</Flex>
	);
};

export default PageLayout;

const PageLayoutSpinner = () => {
	return (
		<Flex flexDir='column' h='100vh' alignItems='center' justifyContent='center'>
			<Spinner size='xl' />
		</Flex>
	);
};
