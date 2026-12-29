import type { FC, ReactNode } from 'react';

import { ApiError } from '@/shared/api';
import { I18nTestProvider, TEST_TOKENS, createDeferred, seedAuthTokens } from '@/test/authTestUtils';
import { ERROR_CODES } from '@seabattle/game-protocol';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { FriendView } from '../../model';

import { removeFriend } from '../../api/friendsApi';
import { RemoveFriendModal } from './index';

vi.mock('../../api/friendsApi', () => ({
  acceptFriendRequest: vi.fn(),
  declineFriendRequest: vi.fn(),
  getFriends: vi.fn(),
  removeFriend: vi.fn(),
  sendFriendRequest: vi.fn(),
  setPresenceMode: vi.fn(),
}));

const FRIEND: FriendView = { userId: 'friend-user-1', displayName: 'Морской_Волк', online: true };

describe('RemoveFriendModal', () => {
  let queryClient: QueryClient;

  const Wrapper: FC<{ children: ReactNode }> = ({ children }) => (
    <I18nTestProvider>
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    </I18nTestProvider>
  );

  const renderModal = (props: Partial<Parameters<typeof RemoveFriendModal>[0]> = {}) => {
    const onClose = props.onClose ?? vi.fn();
    return {
      onClose,
      ...render(<RemoveFriendModal friend={FRIEND} {...props} onClose={onClose} />, { wrapper: Wrapper }),
    };
  };

  beforeEach(() => {
    vi.resetAllMocks();
    window.localStorage.clear();
    seedAuthTokens(TEST_TOKENS);
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
    vi.mocked(removeFriend).mockResolvedValue(undefined);
  });

  it('renders accessible confirmation dialog focused on safe Cancel button', () => {
    renderModal();

    const dialog = screen.getByRole('dialog', { name: 'Удалить друга?' });
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    const descId = dialog.getAttribute('aria-describedby');
    expect(document.getElementById(descId ?? '')?.textContent).toContain('Морской_Волк');
    expect(dialog.querySelector('strong')?.textContent).toBe('Морской_Волк');
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Отмена' }));
  });

  it('deletes by friend.userId and closes only after confirmed 204', async () => {
    const deferred = createDeferred<void>();
    vi.mocked(removeFriend).mockReturnValueOnce(deferred.promise);
    const onClose = vi.fn();
    const onRemoved = vi.fn();
    const user = userEvent.setup({ delay: null });
    renderModal({ onClose, onRemoved });

    await user.click(screen.getByRole('button', { name: 'Удалить' }));

    expect(removeFriend).toHaveBeenCalledWith(TEST_TOKENS.accessToken, 'friend-user-1');
    expect(onRemoved).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();

    await act(async () => {
      deferred.resolve(undefined);
    });

    expect(onRemoved).toHaveBeenCalledTimes(1);
    expect(onRemoved).toHaveBeenCalledWith(FRIEND);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('works when optional onRemoved is not passed', async () => {
    const onClose = vi.fn();
    const user = userEvent.setup({ delay: null });
    renderModal({ onClose });

    await user.click(screen.getByRole('button', { name: 'Удалить' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('blocks close and repeated confirm during pending without losing focus', async () => {
    const deferred = createDeferred<void>();
    vi.mocked(removeFriend).mockReturnValueOnce(deferred.promise);
    const { onClose } = renderModal();
    const user = userEvent.setup({ delay: null });

    await user.click(screen.getByRole('button', { name: 'Удалить' }));

    const confirm = screen.getByRole('button', { name: 'Удаляем…' });
    const cancel = screen.getByRole('button', { name: 'Отмена' });
    expect(confirm.getAttribute('aria-disabled')).toBe('true');
    expect(confirm.getAttribute('aria-busy')).toBe('true');
    expect(cancel.getAttribute('aria-disabled')).toBe('true');

    await user.keyboard('{Escape}');
    await user.click(cancel);
    const backdrop = document.querySelector('.modal');
    expect(backdrop).not.toBeNull();
    fireEvent.click(backdrop as Element);
    expect(onClose).not.toHaveBeenCalled();

    await user.click(confirm);
    expect(removeFriend).toHaveBeenCalledTimes(1);
    expect(document.activeElement).toBe(confirm);

    await act(async () => {
      deferred.resolve(undefined);
    });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('shows error inside open modal on failure, clears it on retry and closes on 204', async () => {
    vi.mocked(removeFriend)
      .mockRejectedValueOnce(new ApiError('Network', 0, ERROR_CODES.NETWORK_ERROR))
      .mockResolvedValueOnce(undefined);
    const onClose = vi.fn();
    const onRemoved = vi.fn();
    const user = userEvent.setup({ delay: null });
    renderModal({ onClose, onRemoved });

    await user.click(screen.getByRole('button', { name: 'Удалить' }));

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toBe('Не удалось подключиться к серверу');
    expect(screen.getByRole('dialog', { name: 'Удалить друга?' })).toBeTruthy();
    expect(onClose).not.toHaveBeenCalled();
    expect(onRemoved).not.toHaveBeenCalled();

    const confirm = screen.getByRole('button', { name: 'Удалить' });
    expect(document.activeElement).toBe(confirm);

    await user.click(confirm);

    expect(onRemoved).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(removeFriend).toHaveBeenCalledTimes(2);
  });

  it('closes via Cancel button, Escape, close icon and backdrop when idle without calling removeFriend', async () => {
    const onClose = vi.fn();
    const user = userEvent.setup({ delay: null });
    renderModal({ onClose });

    await user.click(screen.getByRole('button', { name: 'Отмена' }));
    expect(onClose).toHaveBeenCalledTimes(1);

    await user.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(2);

    const closeIcon = document.querySelector('.modal__close');
    expect(closeIcon).not.toBeNull();
    await user.click(closeIcon as HTMLElement);
    expect(onClose).toHaveBeenCalledTimes(3);

    fireEvent.click(screen.getByRole('dialog', { name: 'Удалить друга?' }));
    expect(onClose).toHaveBeenCalledTimes(3);

    const backdrop = document.querySelector('.modal');
    expect(backdrop).not.toBeNull();
    fireEvent.click(backdrop as Element);
    expect(onClose).toHaveBeenCalledTimes(4);

    expect(removeFriend).not.toHaveBeenCalled();
  });

  it('shows generic fallback message for non-ApiError failures', async () => {
    vi.mocked(removeFriend).mockRejectedValue(new Error('unexpected'));
    const user = userEvent.setup({ delay: null });
    renderModal();

    await user.click(screen.getByRole('button', { name: 'Удалить' }));

    expect((await screen.findByRole('alert')).textContent).toBe('Не удалось выполнить действие. Попробуйте ещё раз.');
  });
});
