import { Box, Flex, Grid, Skeleton, Text, VStack } from "@chakra-ui/react";
import ProfilePost from './ProfilePost';
import useGetUserPosts from '../../hooks/useGetUserPosts';
import useUserProfileStore from "../../store/userProfileStore";
import useAuthStore from "../../store/authStore";
import { useEffect, useState } from "react";
import { collection, documentId, getDocs, query, where } from "firebase/firestore";
import { firestore } from "../../firebase/firebase";
import { BsLock } from "react-icons/bs";

const ProfilePosts = ({ activeTab = "posts" }) => {
  const { isLoading: isPostsLoading, posts } = useGetUserPosts();
  const userProfile = useUserProfileStore((state) => state.userProfile);
  const authUser = useAuthStore((state) => state.user);

  const [tabPosts, setTabPosts] = useState([]);
  const [isTabLoading, setIsTabLoading] = useState(false);

  const isOwnProfile = authUser && userProfile && authUser.uid === userProfile.uid;
  const isFollower = authUser && userProfile && Array.isArray(userProfile.followers) && userProfile.followers.includes(authUser.uid);
  const isLockedPrivateAccount = Boolean(userProfile?.isPrivate && !isOwnProfile && !isFollower);

  useEffect(() => {
    const fetchTabPosts = async () => {
      if (activeTab === "posts" || !userProfile || isLockedPrivateAccount) return;
      setIsTabLoading(true);
      try {
        if (activeTab === "saved") {
          const savedIds = Array.isArray(userProfile.savedPosts) ? userProfile.savedPosts : [];
          if (savedIds.length === 0) {
            setTabPosts([]);
            return;
          }
          const fetched = [];
          for (let i = 0; i < savedIds.length; i += 30) {
            const chunk = savedIds.slice(i, i + 30);
            const q = query(collection(firestore, "posts"), where(documentId(), "in", chunk));
            const snap = await getDocs(q);
            snap.forEach((d) => fetched.push({ id: d.id, ...d.data() }));
          }
          fetched.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
          setTabPosts(fetched);
        } else if (activeTab === "likes") {
          const snap = await getDocs(collection(firestore, "posts"));
          const fetched = [];
          snap.forEach((d) => {
            const data = d.data();
            if (Array.isArray(data.likes) && data.likes.includes(userProfile.uid)) {
              fetched.push({ id: d.id, ...data });
            }
          });
          fetched.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
          setTabPosts(fetched);
        } else if (activeTab === "tagged") {
          const snap = await getDocs(collection(firestore, "posts"));
          const fetched = [];
          snap.forEach((d) => {
            const data = d.data();
            const isTaggedInPost =
              Array.isArray(data.tags) &&
              data.tags.some((t) => t.uid === userProfile.uid || t.username === userProfile.username);
            if (isTaggedInPost) {
              fetched.push({ id: d.id, ...data });
            }
          });
          fetched.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
          setTabPosts(fetched);
        }
      } catch (error) {
        console.error(error);
      } finally {
        setIsTabLoading(false);
      }
    };

    fetchTabPosts();
  }, [activeTab, userProfile, isLockedPrivateAccount]);

  if (isLockedPrivateAccount) {
    return (
      <Flex flexDir='column' alignItems={"center"} justifyContent={"center"} textAlign={"center"} mx={"auto"} my={14} p={6} border={"1px solid"} borderColor={"whiteAlpha.300"} borderRadius={"xl"} maxW={"360px"}>
        <Flex w={"56px"} h={"56px"} borderRadius={"full"} border={"2px solid white"} align={"center"} justify={"center"} mb={3}>
          <BsLock size={26} />
        </Flex>
        <Text fontWeight={"bold"} fontSize={"md"} mb={1}>
          This Account is Private
        </Text>
        <Text fontSize={"xs"} color={"gray.400"}>
          Follow @{userProfile.username} to see their photos and videos.
        </Text>
      </Flex>
    );
  }

  const loading = activeTab === "posts" ? isPostsLoading : isTabLoading;
  const displayedPosts = activeTab === "posts" ? posts : tabPosts;

  if (!loading && displayedPosts.length === 0) {
    return (
      <Flex flexDir='column' textAlign={"center"} mx={"auto"} mt={10}>
        <Text fontSize={"2xl"}>
          {activeTab === "saved"
            ? "No Saved Posts Yet 🔖"
            : activeTab === "likes"
            ? "No Liked Posts Yet ❤️"
            : activeTab === "tagged"
            ? "No Tagged Photos Yet 👤"
            : "No Posts Found 🤔"}
        </Text>
      </Flex>
    );
  }

  return (
    <Grid templateColumns={{ sm: "repeat(1,1fr)", md: "repeat(3,1fr)" }} gap={1} columnGap={1}>
      {loading && [0, 1, 2].map((_, idx) => (
        <VStack key={idx} alignItems={"flex-start"} gap={4}>
          <Skeleton w={"full"}>
            <Box h="300px">contents wrapped</Box>
          </Skeleton>
        </VStack>
      ))}
      {!loading && displayedPosts.map((post) => (
        <ProfilePost post={post} key={post.id} />
      ))}
    </Grid>
  );
};

export default ProfilePosts;
