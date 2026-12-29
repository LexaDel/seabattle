import { beforeEach, describe, expect, it, vi } from 'vitest';

const api = vi.hoisted(() => ({
  apiRequest: vi.fn(),
}));

vi.mock('@/shared/api', () => ({
  apiRequest: api.apiRequest,
}));

import {
  acceptFriendRequest,
  declineFriendRequest,
  getFriends,
  removeFriend,
  sendFriendRequest,
  setPresenceMode,
} from './friendsApi';

describe('friendsApi', () => {
  beforeEach(() => {
    api.apiRequest.mockReset();
    api.apiRequest.mockResolvedValue({ ok: true });
  });

  it('loads the friends overview', async () => {
    await getFriends('access-1');

    expect(api.apiRequest).toHaveBeenCalledWith('/friends', { accessToken: 'access-1' });
  });

  it('sends a friend request by display name', async () => {
    await sendFriendRequest('access-1', { displayName: 'Alice' });

    expect(api.apiRequest).toHaveBeenCalledWith('/friends/requests', {
      method: 'POST',
      body: { displayName: 'Alice' },
      accessToken: 'access-1',
    });
  });

  it('accepts a friend request by encoded id', async () => {
    await acceptFriendRequest('access-1', 'request/1');

    expect(api.apiRequest).toHaveBeenCalledWith('/friends/requests/request%2F1/accept', {
      method: 'POST',
      accessToken: 'access-1',
    });
  });

  it('declines a friend request by encoded id', async () => {
    await declineFriendRequest('access-1', 'request/1');

    expect(api.apiRequest).toHaveBeenCalledWith('/friends/requests/request%2F1/decline', {
      method: 'POST',
      accessToken: 'access-1',
    });
  });

  it('removes a friend by encoded user id', async () => {
    await removeFriend('access-1', 'friend/1');

    expect(api.apiRequest).toHaveBeenCalledWith('/friends/friend%2F1', {
      method: 'DELETE',
      accessToken: 'access-1',
    });
  });

  it('updates the presence mode', async () => {
    await setPresenceMode('access-1', 'INVISIBLE');

    expect(api.apiRequest).toHaveBeenCalledWith('/friends/presence-mode', {
      method: 'PATCH',
      body: { mode: 'INVISIBLE' },
      accessToken: 'access-1',
    });
  });
});
