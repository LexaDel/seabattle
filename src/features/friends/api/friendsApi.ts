import { apiRequest } from '@/shared/api';

import type {
  AcceptFriendRequestResponse,
  DeclineFriendRequestResponse,
  FriendsOverview,
  PresenceMode,
  SendFriendRequestInput,
  SendFriendRequestResponse,
  SetPresenceModeResponse,
} from '../model';

export function getFriends(accessToken: string): Promise<FriendsOverview> {
  return apiRequest('/friends', { accessToken });
}

export function sendFriendRequest(
  accessToken: string,
  input: SendFriendRequestInput,
): Promise<SendFriendRequestResponse> {
  return apiRequest('/friends/requests', {
    method: 'POST',
    body: { displayName: input.displayName },
    accessToken,
  });
}

export function acceptFriendRequest(accessToken: string, requestId: string): Promise<AcceptFriendRequestResponse> {
  return apiRequest(`/friends/requests/${encodeURIComponent(requestId)}/accept`, {
    method: 'POST',
    accessToken,
  });
}

export function declineFriendRequest(accessToken: string, requestId: string): Promise<DeclineFriendRequestResponse> {
  return apiRequest(`/friends/requests/${encodeURIComponent(requestId)}/decline`, {
    method: 'POST',
    accessToken,
  });
}

export function removeFriend(accessToken: string, friendId: string): Promise<void> {
  return apiRequest(`/friends/${encodeURIComponent(friendId)}`, {
    method: 'DELETE',
    accessToken,
  });
}

export function setPresenceMode(accessToken: string, mode: PresenceMode): Promise<SetPresenceModeResponse> {
  return apiRequest('/friends/presence-mode', {
    method: 'PATCH',
    body: { mode },
    accessToken,
  });
}
