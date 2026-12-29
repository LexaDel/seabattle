import type { AuthStatus, AuthUser } from '@/features/auth';
import type { FakeSocket as FakeSocketType } from '@/test/socketTestUtils';
import type { BattleInviteView } from '@seabattle/game-protocol';

import { socketSessionManager } from '@/shared/api';
import { TEST_TOKENS, TEST_USER } from '@/test/authTestUtils';
import { I18nTestProvider } from '@/test/authTestUtils';
import { FakeSocket as FakeSocketClass } from '@/test/socketTestUtils';
import { INVITE_EVENTS } from '@seabattle/game-protocol';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { InvitesRealtimeBridge } from '../../model';
import { IncomingBattleInviteModal } from './index';

const socketApi = vi.hoisted(() => ({
  createSocket: vi.fn(),
}));

const authState = vi.hoisted(() => ({
  status: 'authenticated' as AuthStatus,
  user: null as AuthUser | null,
}));

vi.mock('@/shared/api/socket', () => socketApi);
vi.mock('@/features/auth', () => ({
  useAuth: () => ({ status: authState.status, user: authState.user }),
}));

function makeInvite(id: string, name: string, createdAt: string): BattleInviteView {
  return {
    id,
    roomCode: 'ABCDEFGH',
    initiator: { userId: `user-${id}`, displayName: name },
    invitee: { userId: TEST_USER.id, displayName: TEST_USER.displayName },
    status: 'PENDING',
    createdAt,
    expiresAt: new Date(Date.now() + 55_000).toISOString(),
    respondedAt: null,
    version: 0,
  };
}

describe('IncomingBattleInviteModal realtime + queue integration', () => {
  let queryClient: QueryClient;
  let sockets: FakeSocketType[];

  beforeEach(() => {
    socketSessionManager.setSession(null, null);
    sockets = [];
    socketApi.createSocket.mockReset();
    socketApi.createSocket.mockImplementation((accessToken: string) => {
      const socket = new FakeSocketClass(accessToken);
      sockets.push(socket);
      return socket.asSocket();
    });
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
    authState.status = 'authenticated';
    authState.user = TEST_USER;
  });

  afterEach(() => {
    act(() => {
      socketSessionManager.setSession(null, null);
    });
    vi.restoreAllMocks();
  });

  it('deduplicates repeated invite:new pushes after reconnect and removes cancelled/expired via invite:updated', async () => {
    render(
      <QueryClientProvider client={queryClient}>
        <I18nTestProvider>
          <InvitesRealtimeBridge />
          <IncomingBattleInviteModal />
        </I18nTestProvider>
      </QueryClientProvider>,
    );

    act(() => {
      socketSessionManager.setSession(TEST_TOKENS.accessToken, TEST_USER.id);
    });
    const firstSocket = sockets[0] as FakeSocketType;
    act(() => {
      firstSocket.fire('connect');
    });

    const inviteA = makeInvite('inv-a', 'Алиса', '2026-12-29T10:00:00.000Z');
    const inviteB = makeInvite('inv-b', 'Борис', '2026-12-29T10:00:10.000Z');

    act(() => {
      firstSocket.fire(INVITE_EVENTS.NEW, { invite: inviteB });
      firstSocket.fire(INVITE_EVENTS.NEW, { invite: inviteA });
    });

    const dialog = await screen.findByRole('dialog', { name: 'Приглашение в бой' });
    expect(dialog.textContent).toContain('Алиса');
    expect(dialog.textContent).toContain('Приглашение 1 из 2');

    // Simulate full disconnect and new socket session reconnect -> server re-delivers all live PENDING via invite:new
    act(() => {
      socketSessionManager.setSession(null, null);
    });
    act(() => {
      socketSessionManager.setSession(TEST_TOKENS.accessToken, TEST_USER.id);
    });
    const secondSocket = sockets[1] as FakeSocketType;
    act(() => {
      secondSocket.fire('connect');
      secondSocket.fire(INVITE_EVENTS.NEW, { invite: inviteA });
      secondSocket.fire(INVITE_EVENTS.NEW, { invite: inviteB });
    });

    await waitFor(() => {
      const dialogs = screen.getAllByRole('dialog', { name: 'Приглашение в бой' });
      expect(dialogs).toHaveLength(1);
      expect(dialogs[0]?.textContent).toContain('Приглашение 1 из 2');
      expect(dialogs[0]?.textContent).toContain('Алиса');
    });

    // Initiator cancelled invite A -> server push CANCELLED removes it and shows next
    act(() => {
      secondSocket.fire(INVITE_EVENTS.UPDATED, {
        invite: { ...inviteA, status: 'CANCELLED', version: 1, respondedAt: new Date().toISOString() },
      });
    });
    await waitFor(() => {
      const current = screen.getByRole('dialog', { name: 'Приглашение в бой' });
      expect(current.textContent).toContain('Борис');
      expect(current.textContent).not.toContain('Приглашение 1 из');
    });
    expect(screen.getByRole('status').textContent).toContain('Приглашение от Алиса отменено');

    // Room closed / TTL -> EXPIRED push removes last one and closes modal
    act(() => {
      secondSocket.fire(INVITE_EVENTS.UPDATED, {
        invite: { ...inviteB, status: 'EXPIRED', version: 2, respondedAt: new Date().toISOString() },
      });
    });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.getByRole('status').textContent).toContain('Приглашение от Борис истекло');
  });
});
