import { Box, Flex, Text } from '@chakra-ui/react';
import { BsBookmark, BsGrid3X3, BsPersonSquare, BsSuitHeart } from 'react-icons/bs';
import React from 'react';
import useAuthStore from '../../store/authStore';
import useUserProfileStore from '../../store/userProfileStore';

const ProfileTabs = ({ activeTab, setActiveTab }) => {
  const authUser = useAuthStore((state) => state.user);
  const userProfile = useUserProfileStore((state) => state.userProfile);
  const isOwnProfile = authUser && userProfile && authUser.uid === userProfile.uid;

  return (
    <Flex w={"full"} justifyContent={"center"} gap={{ base: 4, sm: 10 }} textTransform={"uppercase"} fontWeight={"bold"}>
      <Flex
        borderTop={activeTab === "posts" ? "1px solid white" : "none"}
        color={activeTab === "posts" ? "white" : "gray.500"}
        alignItems={"center"}
        p={3}
        gap={1}
        cursor={"pointer"}
        onClick={() => setActiveTab("posts")}
      >
        <Box fontSize={20}>
          <BsGrid3X3 />
        </Box>
        <Text fontSize={12} display={{ base: "none", sm: "block" }}>Posts</Text>
      </Flex>

      {isOwnProfile && (
        <Flex
          borderTop={activeTab === "saved" ? "1px solid white" : "none"}
          color={activeTab === "saved" ? "white" : "gray.500"}
          alignItems={"center"}
          p={3}
          gap={1}
          cursor={"pointer"}
          onClick={() => setActiveTab("saved")}
        >
          <Box fontSize={20}>
            <BsBookmark />
          </Box>
          <Text fontSize={12} display={{ base: "none", sm: "block" }}>Saved</Text>
        </Flex>
      )}

      <Flex
        borderTop={activeTab === "likes" ? "1px solid white" : "none"}
        color={activeTab === "likes" ? "white" : "gray.500"}
        alignItems={"center"}
        p={3}
        gap={1}
        cursor={"pointer"}
        onClick={() => setActiveTab("likes")}
      >
        <Box fontSize={20}>
          <BsSuitHeart fontWeight={"bold"} />
        </Box>
        <Text fontSize={12} display={{ base: "none", sm: "block" }}>Likes</Text>
      </Flex>

      <Flex
        borderTop={activeTab === "tagged" ? "1px solid white" : "none"}
        color={activeTab === "tagged" ? "white" : "gray.500"}
        alignItems={"center"}
        p={3}
        gap={1}
        cursor={"pointer"}
        onClick={() => setActiveTab("tagged")}
      >
        <Box fontSize={20}>
          <BsPersonSquare />
        </Box>
        <Text fontSize={12} display={{ base: "none", sm: "block" }}>Tagged</Text>
      </Flex>
    </Flex>
  );
};

export default ProfileTabs;
