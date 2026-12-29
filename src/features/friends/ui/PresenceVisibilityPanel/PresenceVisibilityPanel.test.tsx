import { createQueryClient } from '@/app/lib';
import { AUTH_ME_QUERY_KEY } from '@/features/auth';
import { ApiError } from '@/shared/api';
import {
  I18nTestProvider,
  QueryTestProvider,
  TEST_TOKENS,
  TEST_USER,
  createDeferred,
  seedAuthTokens,
} from '@/test/authTestUtils';
import { QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { setPresenceMode } from '../../api/friendsApi';
import { PresenceVisibilityPanel } from './PresenceVisibilityPanel';

vi.mock('../../api/friendsApi', () => ({
  acceptFriendRequest: vi.fn(),
  declineFriendRequest: vi.fn(),
  getFriends: vi.fn(),
  removeFriend: vi.fn(),
  sendFriendRequest: vi.fn(),
  setPresenceMode: vi.fn(),
}));

const USER_ID = 'user-1';
const STORAGE_KEY = `seabattle.presence-mode.${USER_ID}`;

const renderPanel = (userId = USER_ID) =>
  render(
    <I18nTestProvider>
      <QueryTestProvider>
        <PresenceVisibilityPanel userId={userId} />
      </QueryTestProvider>
    </I18nTestProvider>,
  );

const getSwitch = () => screen.getByRole('switch', { name: 'Отображаться офлайн' }) as HTMLButtonElement;

describe('PresenceVisibilityPanel', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    window.localStorage.clear();
    seedAuthTokens(TEST_TOKENS);
  });

  it('defaults to the auto mode when no saved mode exists', () => {
    renderPanel();

    expect(getSwitch().getAttribute('aria-checked')).toBe('false');
    expect(screen.getByText('Друзья видят ваш реальный статус, когда вы в сети.')).toBeTruthy();
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('reads the saved invisible mode from localStorage', () => {
    window.localStorage.setItem(STORAGE_KEY, 'INVISIBLE');
    renderPanel();

    expect(getSwitch().getAttribute('aria-checked')).toBe('true');
    expect(screen.getByText('Друзья видят вас офлайн, но соединение и игра продолжаются.')).toBeTruthy();
  });

  it('shows saving state, persists the confirmed mode and announces success', async () => {
    const deferred = createDeferred<{ mode: 'INVISIBLE' }>();
    vi.mocked(setPresenceMode).mockReturnValue(deferred.promise);
    const user = userEvent.setup();
    renderPanel();

    await user.click(getSwitch());

    expect(getSwitch().getAttribute('aria-checked')).toBe('true');
    expect(getSwitch().getAttribute('aria-busy')).toBe('true');
    expect(getSwitch().getAttribute('aria-disabled')).toBe('true');
    expect(getSwitch().disabled).toBe(false);
    expect(screen.getByText('Сохраняем настройку…')).toBeTruthy();
    expect(setPresenceMode).toHaveBeenCalledWith(TEST_TOKENS.accessToken, 'INVISIBLE');

    await act(async () => {
      deferred.resolve({ mode: 'INVISIBLE' });
    });

    await waitFor(() => {
      expect(getSwitch().getAttribute('aria-busy')).toBeNull();
    });
    expect(getSwitch().getAttribute('aria-disabled')).toBeNull();
    expect(getSwitch().getAttribute('aria-checked')).toBe('true');
    expect(window.localStorage.getItem(STORAGE_KEY)).toBe('INVISIBLE');
    expect(screen.getByText('Режим видимости изменён: вы отображаетесь офлайн.')).toBeTruthy();
  });

  it('reverts the switch on error and retries the failed mode', async () => {
    vi.mocked(setPresenceMode)
      .mockRejectedValueOnce(new ApiError('Network down', 0))
      .mockResolvedValueOnce({ mode: 'INVISIBLE' });
    const user = userEvent.setup();
    renderPanel();

    await user.click(getSwitch());

    await waitFor(() => {
      expect(screen.getByRole('alert')).toBeTruthy();
    });
    expect(screen.getByRole('alert').textContent).toContain('Не удалось подключиться к серверу');
    expect(getSwitch().getAttribute('aria-checked')).toBe('false');
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();

    const retryButton = screen.getByRole('button', { name: 'Повторить' });
    await user.click(retryButton);

    await waitFor(() => {
      expect(screen.queryByRole('alert')).toBeNull();
    });
    expect(setPresenceMode).toHaveBeenCalledTimes(2);
  });

  it('keeps focus on retry button and blocks repeated retries while pending', async () => {
    const retryDeferred = createDeferred<{ mode: 'INVISIBLE' }>();
    vi.mocked(setPresenceMode)
      .mockRejectedValueOnce(new ApiError('Network down', 0))
      .mockImplementationOnce(() => retryDeferred.promise);
    const user = userEvent.setup();
    renderPanel();

    await user.click(getSwitch());
    const retryButton = await screen.findByRole('button', { name: 'Повторить' });

    await user.click(retryButton);

    expect(retryButton.getAttribute('aria-disabled')).toBe('true');
    expect((retryButton as HTMLButtonElement).disabled).toBe(false);
    expect(document.activeElement).toBe(retryButton);

    await user.click(retryButton);
    expect(setPresenceMode).toHaveBeenCalledTimes(2);

    await act(async () => {
      retryDeferred.resolve({ mode: 'INVISIBLE' });
    });

    await waitFor(() => {
      expect(screen.queryByRole('alert')).toBeNull();
    });
    expect(setPresenceMode).toHaveBeenLastCalledWith(TEST_TOKENS.accessToken, 'INVISIBLE');
    expect(getSwitch().getAttribute('aria-checked')).toBe('true');
    expect(window.localStorage.getItem(STORAGE_KEY)).toBe('INVISIBLE');
  });

  it('syncs switch from cached server presenceMode even when localStorage is empty and updates from cache changes', async () => {
    const queryClient = createQueryClient();
    queryClient.setQueryData(AUTH_ME_QUERY_KEY, { ...TEST_USER, id: USER_ID, presenceMode: 'INVISIBLE' });

    render(
      <I18nTestProvider>
        <QueryClientProvider client={queryClient}>
          <PresenceVisibilityPanel userId={USER_ID} />
        </QueryClientProvider>
      </I18nTestProvider>,
    );

    await waitFor(() => {
      expect(getSwitch().getAttribute('aria-checked')).toBe('true');
    });

    act(() => {
      queryClient.setQueryData(AUTH_ME_QUERY_KEY, { ...TEST_USER, id: USER_ID, presenceMode: 'AUTO' });
    });

    await waitFor(() => {
      expect(getSwitch().getAttribute('aria-checked')).toBe('false');
    });
  });

  it('updates auth me query cache after a successful visibility mutation', async () => {
    const queryClient = createQueryClient();
    queryClient.setQueryData(AUTH_ME_QUERY_KEY, { ...TEST_USER, id: USER_ID, presenceMode: 'AUTO' });
    vi.mocked(setPresenceMode).mockResolvedValue({ mode: 'INVISIBLE' });
    const user = userEvent.setup({ delay: null });

    render(
      <I18nTestProvider>
        <QueryClientProvider client={queryClient}>
          <PresenceVisibilityPanel userId={USER_ID} />
        </QueryClientProvider>
      </I18nTestProvider>,
    );

    await user.click(getSwitch());

    await waitFor(() => {
      expect(getSwitch().getAttribute('aria-busy')).toBeNull();
    });
    expect(queryClient.getQueryData<{ presenceMode?: string }>(AUTH_ME_QUERY_KEY)?.presenceMode).toBe('INVISIBLE');
    expect(getSwitch().getAttribute('aria-checked')).toBe('true');
  });

  it('syncs switch mode from another tab storage event', () => {
    renderPanel();
    expect(getSwitch().getAttribute('aria-checked')).toBe('false');

    window.localStorage.setItem(STORAGE_KEY, 'INVISIBLE');
    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key: STORAGE_KEY, newValue: 'INVISIBLE' }));
    });
    expect(getSwitch().getAttribute('aria-checked')).toBe('true');

    window.localStorage.removeItem(STORAGE_KEY);
    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key: STORAGE_KEY, newValue: null }));
    });
    expect(getSwitch().getAttribute('aria-checked')).toBe('false');
  });

  it('keeps keyboard focus on switch while saving and blocks repeated toggles', async () => {
    const deferred = createDeferred<{ mode: 'INVISIBLE' }>();
    vi.mocked(setPresenceMode).mockReturnValue(deferred.promise);
    const user = userEvent.setup();
    renderPanel();

    await user.tab();
    expect(document.activeElement).toBe(getSwitch());

    await user.keyboard(' ');

    expect(getSwitch().getAttribute('aria-checked')).toBe('true');
    expect(document.activeElement).toBe(getSwitch());

    await user.keyboard(' ');
    await user.click(getSwitch());
    expect(setPresenceMode).toHaveBeenCalledTimes(1);

    await act(async () => {
      deferred.resolve({ mode: 'INVISIBLE' });
    });
    await waitFor(() => {
      expect(getSwitch().getAttribute('aria-busy')).toBeNull();
    });

    expect(document.activeElement).toBe(getSwitch());
  });

  it('switches from invisible back to auto and saves the confirmed mode', async () => {
    window.localStorage.setItem(STORAGE_KEY, 'INVISIBLE');
    vi.mocked(setPresenceMode).mockResolvedValue({ mode: 'AUTO' });
    const user = userEvent.setup();
    renderPanel();

    await user.click(getSwitch());

    await waitFor(() => {
      expect(window.localStorage.getItem(STORAGE_KEY)).toBe('AUTO');
    });
    expect(setPresenceMode).toHaveBeenCalledWith(TEST_TOKENS.accessToken, 'AUTO');
    expect(getSwitch().getAttribute('aria-checked')).toBe('false');
    expect(screen.getByText('Режим видимости изменён: вы снова отображаетесь в сети.')).toBeTruthy();
  });
});
