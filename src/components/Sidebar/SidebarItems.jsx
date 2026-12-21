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
		</>
	);
};

export default SidebarItems;
