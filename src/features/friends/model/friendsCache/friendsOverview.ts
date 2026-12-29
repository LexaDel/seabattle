import type { FriendRequestView } from './friendRequestView';
import type { FriendView } from './friendView';

export interface FriendsOverview {
  friends: FriendView[];
  incoming: FriendRequestView[];
  outgoing: FriendRequestView[];
}
