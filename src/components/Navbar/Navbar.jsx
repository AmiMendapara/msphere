import { Button, Container, Flex } from "@chakra-ui/react";
import { Link } from "react-router-dom";
import { InstagramLogo } from "../../assets/constants";

const Navbar = () => {
	return (
		<Container maxW={"container.lg"} my={4}>
			<Flex w={"full"} justifyContent={{ base: "center", sm: "space-between" }} alignItems={"center"}>
				<Link to='/'><InstagramLogo /></Link>
				<Flex gap={4}>
					<Link to='/auth'><Button colorScheme={"blue"} size={"sm"}>Login</Button></Link>
					<Link to='/auth'><Button variant={"outline"} size={"sm"}>SignUp</Button></Link>
				</Flex>
			</Flex>
		</Container>
	);
};

export default Navbar;
