import { Flex, VStack, GridItem, Divider, Text, Avatar, Image, useDisclosure, Modal, ModalOverlay, ModalContent, ModalCloseButton, ModalBody, Button } from '@chakra-ui/react';
import { AiFillHeart } from 'react-icons/ai';
import { FaComment } from 'react-icons/fa';
import React, { useState } from 'react';
import { MdDelete } from 'react-icons/md';
import Comment from '../Comment/Comment';
import PostFooter from '../FeedPosts/PostFooter';
import useUserProfileStore from '../../store/userProfileStore';
import useAuthStore from '../../store/authStore';
import useShowToast from '../../hooks/useShowToast';
import { firestore } from '../../firebase/firebase';
import { arrayRemove, deleteDoc, doc, updateDoc } from 'firebase/firestore';
import usePostStore from '../../store/postStore';
import Caption from '../Comment/Caption';

const ProfilePost = ({ post }) => {
  const { isOpen, onOpen, onClose } = useDisclosure();
  const userProfile = useUserProfileStore((state) => state.userProfile);
  const authUser = useAuthStore((state) => state.user);
  const showToast = useShowToast();
  const [isDeleting, setIsDeleting] = useState(false);

  const deletePost = usePostStore((state) => state.deletePost);
  const decrementPostsCount = useUserProfileStore((state) => state.decrementPostsCount);

  const handleDeletePost = async () => {
    if (!window.confirm("Are you sure you want to delete this post?")) return;
    if (isDeleting) return;
    setIsDeleting(true);
    try {
      const userRef = doc(firestore, "users", authUser.uid);
      await deleteDoc(doc(firestore, "posts", post.id));
      await updateDoc(userRef, {
        posts: arrayRemove(post.id)
      });
      deletePost(post.id);
      decrementPostsCount(post.id);
      onClose();
      showToast("Success", "Post deleted successfully", "success");
    } catch (error) {
      showToast("Error", error.message, "error");
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <>
      <GridItem
        cursor={"pointer"}
        borderRadius={4}
        overflow={"hidden"}
        borderColor={"whiteAlpha.300"}
        position={"relative"}
        aspectRatio={1 / 1}
        onClick={onOpen}
      >
        <Flex opacity={0} _hover={{ opacity: 1 }} position={"absolute"} top={0} left={0} right={0} bottom={0} bg={"blackAlpha.700"} transition={"all 0.3s ease"} zIndex={1} justifyContent={"center"}>
          <Flex alignItems={"center"} justifyContent={"center"} gap={50}>
            <Flex>
              <AiFillHeart size={20} />
              <Text fontWeight={"bold"} ml={2}>{post.likes?.length || 0}</Text>
            </Flex>
            <Flex>
              <FaComment size={20} />
              <Text fontWeight={"bold"} ml={2}>{post.comments?.length || 0}</Text>
            </Flex>
          </Flex>
        </Flex>

        <Image src={post.imageURL} alt='profile post' w={"100%"} h={"100%"} objectFit={"cover"} />
      </GridItem>

      <Modal isOpen={isOpen} onClose={onClose} isCentered={true} size={{ base: "full", md: "5xl" }}>
        <ModalOverlay />
        <ModalContent bg={"black"} color={"white"}>
          <ModalCloseButton zIndex={10} />
          <ModalBody bg={"black"} pb={5} pt={{ base: 10, md: 4 }} overflowY={"auto"}>
            <Flex
              gap={4}
              direction={{ base: "column", md: "row" }}
              w={{ base: "100%", sm: "85%", md: "full" }}
              mx={"auto"}
              maxH={{ base: "none", md: "90vh" }}
              minH={{ base: "auto", md: "50vh" }}
            >
              <Flex borderRadius={4} overflow={"hidden"} border={"1px solid"} borderColor={"whiteAlpha.300"} flex={1.5} justifyContent={"center"} alignItems={"center"}>
                <Image src={post.imageURL} alt="profile post" maxH={{ base: "380px", md: "80vh" }} objectFit={"contain"} />
              </Flex>

              <Flex flex={1} flexDir={"column"} px={{ base: 2, md: 10 }} display={"flex"}>
                <Flex alignItems={"center"} justifyContent={"space-between"}>
                  <Flex alignItems={"center"} gap={4}>
                    <Avatar src={userProfile.profilePicURL} size={"sm"} name='User avatar' />
                    <Text fontWeight={"bold"} fontSize={12}>
                      {userProfile.username}
                    </Text>
                  </Flex>
                  {authUser?.uid === userProfile?.uid && (
                    <Button size={"sm"} bg={"transparent"} _hover={{ bg: "whiteAlpha.300", color: "red.600" }} borderRadius={4} p={1} onClick={handleDeletePost} isLoading={isDeleting}>
                      <MdDelete size={20} cursor={"pointer"} />
                    </Button>
                  )}
                </Flex>
                <Divider my={3} bg={"gray.500"} />
                <VStack w={"full"} alignItems={"start"} maxH={{ base: "200px", md: "350px" }} overflow={"auto"}>
                  {post.caption && <Caption post={post} />}
                  {post.comments?.map((comment, index) => (
                    <Comment key={comment.id || index} comment={comment} />
                  ))}
                </VStack>
                <Divider my={3} bg={"gray.800"} />
                <PostFooter isProfilePage={true} post={post} />
              </Flex>
            </Flex>
          </ModalBody>
        </ModalContent>
      </Modal>
    </>
  );
};

export default ProfilePost;
