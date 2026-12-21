import { Box, Container, Flex } from '@chakra-ui/react';
import React from 'react';
import FeedPosts from '../../components/FeedPosts/FeedPosts';
import SuggestedUsers from '../../components/SuggestedUsers/SuggestedUsers';
import StoriesBar from '../../components/FeedPosts/StoriesBar';

const HomePage = () => {
  return (
    <Container maxW={"container.lg"}>
      <Flex gap={{ base: 4, lg: 20 }} direction={{ base: "column", lg: "row" }}>
        {/* મોબાઈલ સ્ક્રીન પર Suggested Users ઉપર દેખાશે */}
        <Box display={{ base: "block", lg: "none" }} w={"full"} pt={4}>
          <SuggestedUsers />
        </Box>

        <Box flex={2} py={{ base: 4, lg: 10 }}>
          <StoriesBar />
          <FeedPosts />
        </Box>

        {/* PC/Laptop સ્ક્રીન પર Suggested Users જમણી બાજુ દેખાશે */}
        <Box flex={3} mr={20} display={{ base: "none", lg: "block" }} maxW={"300px"}>
          <SuggestedUsers />
        </Box>
      </Flex>
    </Container>
  );
};

export default HomePage;
