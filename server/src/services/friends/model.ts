export type FriendRequestStatusView = 'PENDING' | 'ACCEPTED' | 'DECLINED' | 'CANCELLED';

export type PresenceModeView = 'AUTO' | 'INVISIBLE';

export interface FriendUserRef {
  userId: string;
  displayName: string;
}

export interface FriendView {
  userId: string;
  displayName: string;
  online: boolean;
}

export interface FriendRequestView {
  id: string;
  sender: FriendUserRef;
  receiver: FriendUserRef;
  status: FriendRequestStatusView;
  createdAt: string;
  updatedAt: string;
  respondedAt: string | null;
}

export interface FriendshipView {
  id: string;
  userId: string;
  displayName: string;
  createdAt: string;
}

export interface FriendsOverview {
  friends: FriendView[];
  incoming: FriendRequestView[];
  outgoing: FriendRequestView[];
}

export interface SendFriendRequestOutcome {
  request: FriendRequestView;
  created: boolean;
  autoAccepted: boolean;
}
