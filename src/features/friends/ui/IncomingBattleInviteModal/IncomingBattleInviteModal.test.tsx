import type { AuthStatus, AuthUser } from '@/features/auth';
import type { BattleInviteView, RoomView } from '@seabattle/game-protocol';
import type { ReactNode } from 'react';
import type { Socket } from 'socket.io-client';

import { getCurrentLobbyRoom } from '@/features/online-lobby';
import { socketSessionManager, SocketRequestError } from '@/shared/api';
import { BottomSheet, Modal } from '@/shared/ui';
import { TEST_USER } from '@/test/authTestUtils';
import { I18nTestProvider } from '@/test/authTestUtils';
import { ERROR_CODES, INVITE_EVENTS } from '@seabattle/game-protocol';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useOnlineLobbyStore } from '../../../online-lobby/model/onlineLobbyStore';
import { applyIncomingBattleInvite, BATTLE_INVITES_QUERY_KEY } from '../../model';
import { IncomingBattleInviteModal } from './index';

const apiMocks = vi.hoisted(() => ({
  emitWithAck: vi.fn(),
}));

const authState = vi.hoisted(() => ({
  status: 'authenticated' as AuthStatus,
  user: null as AuthUser | null,
}));

vi.mock('@/shared/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/shared/api')>();
  return { ...actual, emitWithAck: apiMocks.emitWithAck };
});

vi.mock('@/features/auth', () => ({
  useAuth: () => ({ status: authState.status, user: authState.user }),
}));

function makeInvite(id: string, name: string, createdAt = '2026-12-29T10:00:00.000Z'): BattleInviteView {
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

function getActiveInviteLiveText(): string | null | undefined {
  return document.querySelector('p[aria-live="polite"]')?.textContent;
}

function makeRoom(): RoomView {
  return {
    roomCode: 'ABCDEFGH',
    status: 'PENDING',
    players: [
      { id: 'host-1', displayName: 'Алиса', ready: false, connected: true },
      { id: TEST_USER.id, displayName: TEST_USER.displayName, ready: false, connected: true },
    ],
    winnerId: null,
    startedAt: null,
    finishedAt: null,
    expiresAt: new Date(Date.now() + 10 * 60_000).toISOString(),
    game: null,
    placement: null,
  };
}

describe('IncomingBattleInviteModal container', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    apiMocks.emitWithAck.mockReset();
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
    vi.spyOn(socketSessionManager, 'getSnapshot').mockReturnValue({
      socket: {} as Socket,
      status: 'online',
      error: null,
    });
    authState.status = 'authenticated';
    authState.user = TEST_USER;
    useOnlineLobbyStore.getState().reset();
    sessionStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  function wrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={queryClient}>
        <I18nTestProvider>{children}</I18nTestProvider>
      </QueryClientProvider>
    );
  }

  function renderModal(onOpenOnlineLobby = vi.fn()) {
    return {
      onOpenOnlineLobby,
      ...render(<IncomingBattleInviteModal onOpenOnlineLobby={onOpenOnlineLobby} />, { wrapper }),
    };
  }

  it('renders nothing for guest, unverified user or empty incoming cache', () => {
    act(() => {
      applyIncomingBattleInvite(queryClient, makeInvite('inv-1', 'Алиса'));
    });

    authState.status = 'guest';
    authState.user = null;
    const guestView = renderModal();
    expect(guestView.container.querySelector('.modal')).toBeNull();
    expect(screen.queryByRole('dialog')).toBeNull();
    guestView.unmount();

    authState.status = 'authenticated';
    authState.user = { ...TEST_USER, emailVerified: false };
    const unverifiedView = renderModal();
    expect(screen.queryByRole('dialog')).toBeNull();
    unverifiedView.unmount();

    authState.user = TEST_USER;
    act(() => {
      queryClient.removeQueries({ queryKey: BATTLE_INVITES_QUERY_KEY });
    });
    renderModal();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('opens dialog with server initiator name and accepts into room then calls onOpenOnlineLobby', async () => {
    const user = userEvent.setup();
    const invite = makeInvite('inv-1', 'Морской_Волк');
    act(() => {
      applyIncomingBattleInvite(queryClient, invite);
    });
    apiMocks.emitWithAck.mockResolvedValueOnce(makeRoom());
    const onOpenOnlineLobby = vi.fn();

    renderModal(onOpenOnlineLobby);
    const dialog = await screen.findByRole('dialog', { name: 'Приглашение в бой' });
    expect(dialog.textContent).toContain('Морской_Волк');
    expect(dialog.textContent).not.toContain('Капитан');

    await user.click(screen.getByRole('button', { name: 'Принять' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

    expect(apiMocks.emitWithAck).toHaveBeenCalledWith(expect.anything(), INVITE_EVENTS.ACCEPT, { inviteId: 'inv-1' });
    expect(getCurrentLobbyRoom()?.roomCode).toBe('ABCDEFGH');
    expect(onOpenOnlineLobby).toHaveBeenCalledTimes(1);
  });

  it('shows pending status and stays on page until accept ack resolves, without closing on early ACCEPTED push', async () => {
    const user = userEvent.setup();
    const first = makeInvite('inv-1', 'Алиса');
    act(() => {
      applyIncomingBattleInvite(queryClient, first);
    });

    let resolveAck!: (room: RoomView) => void;
    apiMocks.emitWithAck.mockImplementationOnce(
      () =>
        new Promise<RoomView>((resolve) => {
          resolveAck = resolve;
        }),
    );

    const onOpenOnlineLobby = vi.fn();
    renderModal(onOpenOnlineLobby);

    await screen.findByRole('dialog', { name: 'Приглашение в бой' });
    await user.click(screen.getByRole('button', { name: 'Принять' }));

    expect(await screen.findByRole('button', { name: 'Принимаем…' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Отклонить' })).toHaveProperty('disabled', true);
    expect(screen.getByRole('status').textContent).toContain('подключаем вас к комнате');
    expect(onOpenOnlineLobby).not.toHaveBeenCalled();

    // Early invite:updated ACCEPTED push (server sends it before ack) must not unmount pending modal
    act(() => {
      applyIncomingBattleInvite(queryClient, { ...first, status: 'ACCEPTED', version: 1 });
    });
    expect(screen.getByRole('dialog', { name: 'Приглашение в бой' }).textContent).toContain('Алиса');

    const room = makeRoom();
    await act(async () => {
      resolveAck(room);
    });

    await waitFor(() => expect(onOpenOnlineLobby).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Приглашение в бой' })).toBeNull());
    expect(getCurrentLobbyRoom()?.roomCode).toBe('ABCDEFGH');
  });

  it('declines current invite via button and shows next queued invite', async () => {
    const user = userEvent.setup();
    const first = makeInvite('inv-1', 'Алиса', '2026-12-29T10:00:00.000Z');
    const second = makeInvite('inv-2', 'Борис', '2026-12-29T10:00:10.000Z');
    act(() => {
      applyIncomingBattleInvite(queryClient, second);
      applyIncomingBattleInvite(queryClient, first);
    });
    apiMocks.emitWithAck.mockResolvedValueOnce({ invite: { ...first, status: 'DECLINED', version: 1 } });

    renderModal();
    const firstDialog = await screen.findByRole('dialog', { name: 'Приглашение в бой' });
    expect(firstDialog.textContent).toContain('Алиса');

    await user.click(screen.getByRole('button', { name: 'Отклонить' }));
    await waitFor(() => {
      const dialogs = screen.getAllByRole('dialog', { name: 'Приглашение в бой' });
      expect(dialogs).toHaveLength(1);
      expect(dialogs[0]?.textContent).toContain('Борис');
      expect(dialogs[0]?.textContent).not.toContain('Алиса');
    });
    expect(apiMocks.emitWithAck).toHaveBeenCalledWith(expect.anything(), INVITE_EVENTS.DECLINE, {
      inviteId: 'inv-1',
    });
  });

  it('keeps dialog open with inline Alert on accept failure and does not navigate away', async () => {
    const user = userEvent.setup();
    act(() => {
      applyIncomingBattleInvite(queryClient, makeInvite('inv-1', 'Алиса'));
    });
    apiMocks.emitWithAck.mockRejectedValueOnce(
      new SocketRequestError('Player already has an active game', ERROR_CODES.CONFLICT),
    );

    const onOpenOnlineLobby = vi.fn();
    renderModal(onOpenOnlineLobby);

    await screen.findByRole('dialog', { name: 'Приглашение в бой' });
    await user.click(screen.getByRole('button', { name: 'Принять' }));

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain(
      'У вас уже есть активная партия или комната. Завершите её, чтобы принять приглашение.',
    );
    expect(screen.getByRole('dialog', { name: 'Приглашение в бой' })).toBeTruthy();
    expect(onOpenOnlineLobby).not.toHaveBeenCalled();
    expect(getCurrentLobbyRoom()).toBeNull();
  });

  it('announces active invite and queue updates in aria-live region and clears it when queue empties', async () => {
    const user = userEvent.setup();
    const first = makeInvite('inv-1', 'Алиса', '2026-12-29T10:00:00.000Z');
    const second = makeInvite('inv-2', 'Борис', '2026-12-29T10:00:10.000Z');

    act(() => {
      applyIncomingBattleInvite(queryClient, first);
    });
    apiMocks.emitWithAck
      .mockResolvedValueOnce({ invite: { ...first, status: 'DECLINED', version: 1 } })
      .mockResolvedValueOnce({ invite: { ...second, status: 'DECLINED', version: 1 } });

    renderModal();
    await screen.findByRole('dialog', { name: 'Приглашение в бой' });
    expect(getActiveInviteLiveText()).toBe('Приглашение в бой от Алиса.');
    expect(document.querySelector('p[aria-live="polite"]')?.getAttribute('aria-atomic')).toBe('true');

    // New invite arrives while modal is already open -> live-region announces updated queue
    act(() => {
      applyIncomingBattleInvite(queryClient, second);
    });
    expect(getActiveInviteLiveText()).toBe('Приглашение в бой от Алиса. В очереди: 2.');

    // Keyboard activation of focused Decline button (Enter) advances queue and announces next initiator
    const declineButton = screen.getByRole('button', { name: 'Отклонить' });
    declineButton.focus();
    fireEvent.keyDown(declineButton, { key: 'Enter' });
    await user.click(declineButton);
    await waitFor(() => {
      const dialogs = screen.getAllByRole('dialog', { name: 'Приглашение в бой' });
      expect(dialogs).toHaveLength(1);
      expect(dialogs[0]?.textContent).toContain('Борис');
    });
    expect(getActiveInviteLiveText()).toBe('Приглашение в бой от Борис.');

    await user.click(screen.getByRole('button', { name: 'Отклонить' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(getActiveInviteLiveText()).toBe('');
  });

  it('ignores Escape at container level without accepting or closing, restores focus to trigger after close', async () => {
    const user = userEvent.setup();
    const outside = document.createElement('button');
    outside.type = 'button';
    outside.textContent = 'page-trigger';
    document.body.appendChild(outside);
    outside.focus();

    act(() => {
      applyIncomingBattleInvite(queryClient, makeInvite('inv-1', 'Алиса'));
    });
    apiMocks.emitWithAck.mockResolvedValueOnce({
      invite: { ...makeInvite('inv-1', 'Алиса'), status: 'DECLINED', version: 1 },
    });

    const view = renderModal();
    await screen.findByRole('dialog', { name: 'Приглашение в бой' });
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Принять' }));

    await user.keyboard('{Escape}');
    expect(screen.getByRole('dialog', { name: 'Приглашение в бой' })).toBeTruthy();
    expect(apiMocks.emitWithAck).not.toHaveBeenCalled();
    expect(getCurrentLobbyRoom()).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Отклонить' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(document.activeElement).toBe(outside);

    view.unmount();
    outside.remove();
  });

  it('returns focus to Accept button after failed accept ack when focus fell out of dialog during pending', async () => {
    const user = userEvent.setup();
    act(() => {
      applyIncomingBattleInvite(queryClient, makeInvite('inv-1', 'Алиса'));
    });

    let rejectAck!: (error: unknown) => void;
    apiMocks.emitWithAck.mockImplementationOnce(
      () =>
        new Promise<RoomView>((_resolve, reject) => {
          rejectAck = reject;
        }),
    );

    renderModal();
    await screen.findByRole('dialog', { name: 'Приглашение в бой' });
    const accept = screen.getByRole('button', { name: 'Принять' });
    await user.click(accept);
    await screen.findByRole('button', { name: 'Принимаем…' });

    // Simulate browser dropping focus to body while button is disabled
    const outside = document.createElement('button');
    outside.type = 'button';
    document.body.appendChild(outside);
    outside.focus();
    outside.blur();
    expect(document.activeElement).toBe(document.body);

    await act(async () => {
      rejectAck(new SocketRequestError('Player already has an active game', ERROR_CODES.CONFLICT));
    });

    await screen.findByRole('alert');
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Принять' }));
    outside.remove();
  });

  it('shows unobtrusive status notice after decline closes the last invite window', async () => {
    const user = userEvent.setup();
    act(() => {
      applyIncomingBattleInvite(queryClient, makeInvite('inv-1', 'Морской_Волк'));
    });
    apiMocks.emitWithAck.mockResolvedValueOnce({
      invite: { ...makeInvite('inv-1', 'Морской_Волк'), status: 'DECLINED', version: 1 },
    });

    renderModal();
    await screen.findByRole('dialog', { name: 'Приглашение в бой' });
    await user.click(screen.getByRole('button', { name: 'Отклонить' }));

    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Приглашение в бой' })).toBeNull());
    const notice = await screen.findByRole('status');
    expect(notice.textContent).toBe('Приглашение от Морской_Волк отклонено');
    expect(document.querySelector('.incoming-battle-invite-notice')).not.toBeNull();
  });

  it('shows unobtrusive non-modal notice when handled invite fails with terminal error and advances queue', async () => {
    const user = userEvent.setup();
    const first = makeInvite('inv-1', 'Алиса', '2026-12-29T10:00:00.000Z');
    const second = makeInvite('inv-2', 'Борис', '2026-12-29T10:00:10.000Z');
    act(() => {
      applyIncomingBattleInvite(queryClient, first);
      applyIncomingBattleInvite(queryClient, second);
    });
    apiMocks.emitWithAck.mockRejectedValueOnce(new SocketRequestError('Expired', ERROR_CODES.INVITE_EXPIRED));

    renderModal();
    await screen.findByRole('dialog', { name: 'Приглашение в бой' });
    await user.click(screen.getByRole('button', { name: 'Принять' }));

    const notice = await screen.findByRole('status');
    expect(notice.textContent).toContain('Приглашение истекло.');
    await waitFor(() => {
      const dialogs = screen.getAllByRole('dialog', { name: 'Приглашение в бой' });
      expect(dialogs).toHaveLength(1);
      expect(dialogs[0]?.textContent).toContain('Борис');
    });
  });

  it('queues behind other open Modal/BottomSheet, announces via aria-live and resumes with queue position after close', async () => {
    act(() => {
      applyIncomingBattleInvite(queryClient, makeInvite('inv-1', 'Алиса', '2026-12-29T10:00:00.000Z'));
    });

    const onSheetClose = vi.fn();
    const view = render(
      <>
        <IncomingBattleInviteModal />
        <Modal instanceId="user-modal" ariaLabel="Другое окно">
          body
        </Modal>
      </>,
      { wrapper },
    );

    expect(screen.queryByRole('dialog', { name: 'Приглашение в бой' })).toBeNull();
    expect(screen.getByRole('dialog', { name: 'Другое окно' })).toBeTruthy();
    expect(document.querySelector('p[aria-live="polite"]')?.textContent).toBe(
      'Новое приглашение в бой от Алиса. Появится после закрытия текущего окна.',
    );

    act(() => {
      applyIncomingBattleInvite(queryClient, makeInvite('inv-2', 'Борис', '2026-12-29T10:00:10.000Z'));
    });
    expect(document.querySelector('p[aria-live="polite"]')?.textContent).toContain('2');

    act(() => {
      applyIncomingBattleInvite(queryClient, makeInvite('inv-3', 'Виктор', '2026-12-29T10:00:20.000Z'));
    });
    expect(document.querySelector('p[aria-live="polite"]')?.textContent).toContain('3');

    // Close the other Modal -> invite modal appears showing queue position and oldest invite
    view.rerender(
      <>
        <IncomingBattleInviteModal />
      </>,
    );
    const inviteDialog = await screen.findByRole('dialog', { name: 'Приглашение в бой' });
    expect(inviteDialog.textContent).toContain('Приглашение 1 из 3');
    expect(inviteDialog.textContent).toContain('Алиса');

    // Open BottomSheet -> invite modal defers again without overlapping
    view.rerender(
      <>
        <IncomingBattleInviteModal />
        <BottomSheet isOpen onClose={onSheetClose} title="Шторка языка">
          content
        </BottomSheet>
      </>,
    );
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Приглашение в бой' })).toBeNull());
    expect(screen.getByRole('dialog', { name: 'Шторка языка' })).toBeTruthy();

    // Close BottomSheet -> invite modal returns
    view.rerender(
      <>
        <IncomingBattleInviteModal />
      </>,
    );
    await screen.findByRole('dialog', { name: 'Приглашение в бой' });
  });

  it('closes dialog automatically when invite leaves PENDING in realtime cache', async () => {
    const invite = makeInvite('inv-1', 'Алиса');
    act(() => {
      applyIncomingBattleInvite(queryClient, invite);
    });
    renderModal();
    expect(await screen.findByRole('dialog')).toBeTruthy();

    act(() => {
      applyIncomingBattleInvite(queryClient, { ...invite, status: 'CANCELLED', version: 1 });
    });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });
});
