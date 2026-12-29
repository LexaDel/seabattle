import type { AuthStatus, AuthUser } from '@/features/auth';
import type { FakeSocket } from '@/test/socketTestUtils';
import type { BattleInviteView } from '@seabattle/game-protocol';

import { socketSessionManager } from '@/shared/api';
import { TEST_TOKENS, TEST_USER } from '@/test/authTestUtils';
import { FakeSocket as FakeSocketClass } from '@/test/socketTestUtils';
import { INVITE_EVENTS } from '@seabattle/game-protocol';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { BATTLE_INVITES_QUERY_KEY, EMPTY_BATTLE_INVITES_CACHE } from './battleInvitesCache';
import { InvitesRealtimeBridge } from './InvitesRealtimeBridge';

const socketApi = vi.hoisted(() => ({
  createSocket: vi.fn(),
}));

const authState = vi.hoisted(() => ({
  status: 'authenticated' as AuthStatus,
  user: null as AuthUser | null,
}));

vi.mock('../../../shared/api/socket', () => socketApi);
vi.mock('../../auth/model/useAuth', () => ({
  useAuth: () => ({ status: authState.status, user: authState.user }),
}));

const USER_ID = TEST_USER.id;

function makeInvite(overrides: Partial<BattleInviteView> = {}): BattleInviteView {
  return {
    id: 'inv-rt-1',
    roomCode: 'ROOM0001',
    initiator: { userId: 'friend-1', displayName: 'Alice' },
    invitee: { userId: USER_ID, displayName: TEST_USER.displayName },
    status: 'PENDING',
    createdAt: '2026-12-29T10:00:00.000Z',
    expiresAt: '2026-12-29T10:01:00.000Z',
    respondedAt: null,
    version: 0,
    ...overrides,
  };
}

describe('InvitesRealtimeBridge', () => {
  let queryClient: QueryClient;
  let sockets: FakeSocket[];

  beforeEach(() => {
    vi.resetAllMocks();
    socketSessionManager.setSession(null, null);
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false, staleTime: Infinity } },
    });
    sockets = [];
    socketApi.createSocket.mockImplementation((accessToken: string) => {
      const socket = new FakeSocketClass(accessToken);
      sockets.push(socket);
      return socket.asSocket();
    });
    authState.status = 'authenticated';
    authState.user = TEST_USER;
  });

  function renderBridge() {
    return render(
      <QueryClientProvider client={queryClient}>
        <InvitesRealtimeBridge />
      </QueryClientProvider>,
    );
  }

  function connectSession(userId = USER_ID): FakeSocket {
    act(() => {
      socketSessionManager.setSession(TEST_TOKENS.accessToken, userId);
    });
    const current = sockets.at(-1)!;
    act(() => {
      current.fire('connect');
    });
    return current;
  }

  function readCache() {
    return queryClient.getQueryData<typeof EMPTY_BATTLE_INVITES_CACHE>(BATTLE_INVITES_QUERY_KEY);
  }

  it('caches incoming invite:new only for current user and removes from incoming on terminal invite:updated', () => {
    renderBridge();
    const socket = connectSession();

    act(() => {
      socket.fire(INVITE_EVENTS.NEW, { invite: makeInvite() });
    });
    expect(readCache()?.incoming['inv-rt-1']).toBeDefined();

    // Duplicate delivery with same id updates rather than duplicating.
    act(() => {
      socket.fire(INVITE_EVENTS.NEW, { invite: makeInvite({ version: 0 }) });
    });
    expect(Object.keys(readCache()?.incoming ?? {})).toHaveLength(1);

    // Invite addressed to someone else or malformed payload is ignored.
    act(() => {
      socket.fire(INVITE_EVENTS.NEW, {
        invite: makeInvite({ id: 'other-target', invitee: { userId: 'someone-else', displayName: 'X' } }),
      });
      socket.fire(INVITE_EVENTS.NEW, { invite: { bad: true } });
      socket.fire(INVITE_EVENTS.UPDATED, { invite: { bad: true } });
    });
    expect(readCache()?.incoming['other-target']).toBeUndefined();

    act(() => {
      socket.fire(INVITE_EVENTS.UPDATED, {
        invite: makeInvite({ status: 'DECLINED', version: 1, respondedAt: '2026-12-29T10:00:10.000Z' }),
      });
    });
    expect(readCache()?.incoming['inv-rt-1']).toBeUndefined();
  });

  it('tracks outgoing invite:updated for initiator and ignores unrelated user invites', () => {
    renderBridge();
    const socket = connectSession();

    const mineOutgoing = makeInvite({
      id: 'my-out',
      initiator: { userId: USER_ID, displayName: TEST_USER.displayName },
      invitee: { userId: 'friend-1', displayName: 'Alice' },
    });
    const unrelated = makeInvite({
      id: 'unrelated',
      initiator: { userId: 'u-x', displayName: 'X' },
      invitee: { userId: 'u-y', displayName: 'Y' },
    });

    act(() => {
      socket.fire(INVITE_EVENTS.UPDATED, { invite: mineOutgoing });
      socket.fire(INVITE_EVENTS.UPDATED, { invite: unrelated });
    });

    expect(readCache()?.outgoing['my-out']?.status).toBe('PENDING');
    expect(readCache()?.outgoing['unrelated']).toBeUndefined();

    act(() => {
      socket.fire(INVITE_EVENTS.UPDATED, { invite: { ...mineOutgoing, status: 'ACCEPTED', version: 1 } });
    });
    expect(readCache()?.outgoing['my-out']?.status).toBe('ACCEPTED');
  });

  it('ignores events when user is not authenticated or email unverified and clears cache on logout/user switch', () => {
    authState.status = 'loading';
    authState.user = null;
    renderBridge();

    act(() => {
      socketSessionManager.setSession(TEST_TOKENS.accessToken, USER_ID);
    });
    const socket = sockets.at(-1)!;
    act(() => {
      socket.fire(INVITE_EVENTS.NEW, { invite: makeInvite() });
      socket.fire(INVITE_EVENTS.UPDATED, { invite: makeInvite() });
    });
    expect(readCache()?.incoming).toBeUndefined();

    authState.status = 'authenticated';
    authState.user = TEST_USER;
    act(() => {
      socketSessionManager.setSession(null, null);
    });
    // Switch back to authenticated triggers clear of previous user's cache.
    act(() => {
      socketSessionManager.setSession(TEST_TOKENS.accessToken, 'second-user');
    });
    expect(readCache()).toBeUndefined();

    // Unverified email user is treated as inactive.
    authState.user = { ...TEST_USER, emailVerified: false };
    socketSessionManager.setSession(null, null);
    renderBridge();
    const inactiveSocket = sockets.at(-1)!;
    act(() => {
      inactiveSocket.fire(INVITE_EVENTS.NEW, { invite: makeInvite({ id: 'for-inactive' }) });
    });
    expect(readCache()?.incoming['for-inactive']).toBeUndefined();
  });
});
