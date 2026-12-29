import type { BattleInviteView, FriendRequestEventPayload } from '@seabattle/game-protocol';

export type FriendRequestStatusView = 'PENDING' | 'ACCEPTED' | 'DECLINED' | 'CANCELLED';

export type PresenceMode = 'AUTO' | 'INVISIBLE';

export interface FriendUserRef {
  userId: string;
  displayName: string;
}

export interface FriendView {
  userId: string;
  displayName: string;
  online: boolean;
}

export type FriendRequestView = FriendRequestEventPayload['request'];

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

export interface SendFriendRequestInput {
  displayName: string;
}

export interface SendFriendRequestResponse {
  request: FriendRequestView;
}

export interface AcceptFriendRequestResponse {
  friendship: FriendshipView;
}

export interface DeclineFriendRequestResponse {
  request: FriendRequestView;
}

export interface SetPresenceModeResponse {
  mode: PresenceMode;
}

export interface BattleInvitesCache {
  incoming: Record<string, BattleInviteView>;
  outgoing: Record<string, BattleInviteView>;
}

export interface SendBattleInviteInput {
  inviteeId: string;
  currentUserId?: string;
}
