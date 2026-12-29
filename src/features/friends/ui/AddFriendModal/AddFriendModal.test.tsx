import type { FC, ReactNode } from 'react';

import { ApiError } from '@/shared/api';
import { I18nTestProvider, TEST_TOKENS, createDeferred, seedAuthTokens } from '@/test/authTestUtils';
import { ERROR_CODES } from '@seabattle/game-protocol';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { sendFriendRequest } from '../../api/friendsApi';
import { FRIENDS_QUERY_KEY, type FriendRequestView, type FriendsOverview } from '../../model';
import { AddFriendModal } from './index';

vi.mock('../../api/friendsApi', () => ({
  acceptFriendRequest: vi.fn(),
  declineFriendRequest: vi.fn(),
  getFriends: vi.fn(),
  removeFriend: vi.fn(),
  sendFriendRequest: vi.fn(),
  setPresenceMode: vi.fn(),
}));

const createRequest = (overrides: Partial<FriendRequestView> = {}): FriendRequestView => ({
  id: 'request-1',
  sender: { userId: 'user-1', displayName: 'Alice' },
  receiver: { userId: 'user-2', displayName: 'Bob' },
  status: 'PENDING',
  createdAt: '2026-12-28T10:00:00.000Z',
  updatedAt: '2026-12-28T10:00:00.000Z',
  respondedAt: null,
  ...overrides,
});

const createOverview = (outgoing: FriendRequestView[] = []): FriendsOverview => ({
  friends: [],
  incoming: [],
  outgoing,
});

const TriggerHarness: FC = () => {
  const [open, setOpen] = useState(false);
  const handleOpen = () => {
    setOpen(true);
  };
  const handleClose = () => {
    setOpen(false);
  };
  return (
    <>
      <button type="button" onClick={handleOpen}>
        Добавить друга
      </button>
      {open && <AddFriendModal onClose={handleClose} />}
    </>
  );
};

describe('AddFriendModal', () => {
  let queryClient: QueryClient;

  const Wrapper: FC<{ children: ReactNode }> = ({ children }) => (
    <I18nTestProvider>
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    </I18nTestProvider>
  );

  const renderModal = (onClose = vi.fn()) => ({
    onClose,
    ...render(<AddFriendModal onClose={onClose} />, { wrapper: Wrapper }),
  });

  beforeEach(() => {
    vi.resetAllMocks();
    window.localStorage.clear();
    seedAuthTokens(TEST_TOKENS);
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
  });

  it('renders an accessible dialog and focuses the displayName input on open', () => {
    renderModal();

    const dialog = screen.getByRole('dialog', { name: 'Добавить друга' });
    const input = screen.getByRole('textbox', { name: 'Имя игрока (displayName)' });

    expect(dialog.getAttribute('aria-modal')).toBe('true');
    const describedById = dialog.getAttribute('aria-describedby');
    expect(document.getElementById(describedById ?? '')?.textContent).toContain('displayName');
    expect(document.activeElement).toBe(input);
    expect(screen.getByText('От 1 до 30 символов, без учёта регистра. Поиск по email не выполняется.')).toBeTruthy();
  });

  it('validates empty, whitespace-only and too-long names locally without calling API', async () => {
    const user = userEvent.setup({ delay: null });
    renderModal();
    const input = screen.getByRole('textbox', { name: 'Имя игрока (displayName)' }) as HTMLInputElement;
    const submit = screen.getByRole('button', { name: 'Отправить заявку' });

    await user.click(submit);
    expect(screen.getByRole('alert').textContent).toBe('Введите имя игрока от 1 до 30 символов.');
    expect(input.getAttribute('aria-invalid')).toBe('true');
    expect(document.activeElement).toBe(input);

    await user.type(input, '  ');
    expect(screen.queryByRole('alert')).toBeNull();

    await user.click(submit);
    expect(screen.getByRole('alert').textContent).toBe('Введите имя игрока от 1 до 30 символов.');

    await user.clear(input);
    await user.type(input, 'x'.repeat(31));
    await user.click(submit);
    expect(screen.getByRole('alert').textContent).toBe('Введите имя игрока от 1 до 30 символов.');
    expect(sendFriendRequest).not.toHaveBeenCalled();
  });

  it('submits trimmed name, shows loading without focus loss and ignores repeated submits', async () => {
    const deferred = createDeferred<{ request: FriendRequestView }>();
    vi.mocked(sendFriendRequest).mockReturnValue(deferred.promise);
    const user = userEvent.setup({ delay: null });
    renderModal();

    const input = screen.getByRole('textbox', { name: 'Имя игрока (displayName)' }) as HTMLInputElement;
    await user.click(input);
    await user.keyboard('  Bob  ');
    await user.keyboard('{Enter}');

    expect(sendFriendRequest).toHaveBeenCalledTimes(1);
    expect(sendFriendRequest).toHaveBeenCalledWith(TEST_TOKENS.accessToken, { displayName: 'Bob' });

    const form = input.closest('form');
    const submit = screen.getByRole('button', { name: 'Отправляем…' });
    expect(form?.getAttribute('aria-busy')).toBe('true');
    expect(input.readOnly).toBe(true);
    expect(input.disabled).toBe(false);
    expect(submit.getAttribute('aria-disabled')).toBe('true');
    expect(document.activeElement).toBe(input);

    await user.keyboard('{Enter}');
    expect(sendFriendRequest).toHaveBeenCalledTimes(1);

    await act(async () => {
      deferred.resolve({ request: createRequest({ id: 'req-new', status: 'PENDING' }) });
    });

    const statusAlert = await screen.findByRole('status');
    expect(statusAlert.textContent).toBe('Заявка отправлена пользователю Bob');
    expect(input.value).toBe('');
    expect(input.readOnly).toBe(false);
    expect(form?.getAttribute('aria-busy')).toBeNull();
    expect(screen.getByRole('button', { name: 'Отправить заявку' }).getAttribute('aria-disabled')).toBeNull();
  });

  it('accepts a 30-character name at the boundary', async () => {
    const name = 'a'.repeat(30);
    vi.mocked(sendFriendRequest).mockResolvedValue({ request: createRequest() });
    const user = userEvent.setup({ delay: null });
    renderModal();

    await user.type(screen.getByRole('textbox', { name: 'Имя игрока (displayName)' }), name);
    await user.click(screen.getByRole('button', { name: 'Отправить заявку' }));

    await screen.findByRole('status');
    expect(sendFriendRequest).toHaveBeenCalledWith(TEST_TOKENS.accessToken, { displayName: name });
  });

  it('shows «Заявка уже отправлена» for an idempotent repeat of an existing outgoing request', async () => {
    queryClient.setQueryData<FriendsOverview>(
      FRIENDS_QUERY_KEY,
      createOverview([createRequest({ id: 'req-existing' })]),
    );
    vi.mocked(sendFriendRequest).mockResolvedValue({
      request: createRequest({ id: 'req-existing', status: 'PENDING' }),
    });
    const user = userEvent.setup({ delay: null });
    renderModal();

    await user.type(screen.getByRole('textbox', { name: 'Имя игрока (displayName)' }), 'Bob');
    await user.click(screen.getByRole('button', { name: 'Отправить заявку' }));

    expect((await screen.findByRole('status')).textContent).toBe('Заявка уже отправлена');
  });

  it('shows mutual friendship success when server auto-accepts a mutual request', async () => {
    vi.mocked(sendFriendRequest).mockResolvedValue({
      request: createRequest({
        status: 'ACCEPTED',
        receiver: { userId: 'user-2', displayName: 'Bobby' },
      }),
    });
    const user = userEvent.setup({ delay: null });
    renderModal();

    await user.type(screen.getByRole('textbox', { name: 'Имя игрока (displayName)' }), 'bobby');
    await user.click(screen.getByRole('button', { name: 'Отправить заявку' }));

    expect((await screen.findByRole('status')).textContent).toBe('Вы теперь друзья с Bobby');
  });

  it.each([
    ['code USER_NOT_FOUND', new ApiError('User not found', 404, ERROR_CODES.USER_NOT_FOUND)],
    ['status 404 fallback', new ApiError('Not found', 404, ERROR_CODES.NOT_FOUND)],
  ])('shows «ничего не найдено» inline on input and keeps field active (%s)', async (_label, error) => {
    vi.mocked(sendFriendRequest).mockRejectedValue(error);
    const user = userEvent.setup({ delay: null });
    renderModal();

    const input = screen.getByRole('textbox', { name: 'Имя игрока (displayName)' }) as HTMLInputElement;
    await user.type(input, 'Ghost');
    await user.click(screen.getByRole('button', { name: 'Отправить заявку' }));

    await waitFor(() => {
      expect(input.getAttribute('aria-invalid')).toBe('true');
    });

    const alert = screen.getByRole('alert');
    expect(alert.textContent).toBe('Пользователь с таким именем не найден.');
    const describedBy = input.getAttribute('aria-describedby') ?? '';
    expect(describedBy.split(' ')).toContain(alert.id);
    expect(input.disabled).toBe(false);
    expect(input.readOnly).toBe(false);
    expect(document.activeElement).toBe(input);
    expect(screen.queryByRole('status')).toBeNull();

    await user.type(input, 's');
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it.each<[string, Error, string]>([
    ['self', new ApiError('Self', 409, ERROR_CODES.FRIEND_SELF_REQUEST), 'Нельзя добавить себя в друзья.'],
    [
      'already friends',
      new ApiError('Already', 409, ERROR_CODES.ALREADY_FRIENDS),
      'Вы уже друзья с этим пользователем.',
    ],
    ['processed', new ApiError('Processed', 409, ERROR_CODES.FRIEND_REQUEST_PROCESSED), 'Заявка уже обработана.'],
    ['rate limited', new ApiError('Rate', 429, ERROR_CODES.RATE_LIMITED), 'Слишком много действий. Попробуйте позже.'],
    ['validation', new ApiError('Invalid', 400, ERROR_CODES.VALIDATION_ERROR), 'Проверьте введённые данные.'],
    [
      'unverified email',
      new ApiError('Forbidden', 403, ERROR_CODES.EMAIL_NOT_VERIFIED),
      'Подтвердите email, чтобы пользоваться друзьями.',
    ],
    ['network', new ApiError('Network', 0, ERROR_CODES.NETWORK_ERROR), 'Не удалось подключиться к серверу'],
    ['unknown', new Error('unexpected'), 'Не удалось выполнить действие. Попробуйте ещё раз.'],
  ])('shows mapped Alert error without closing the modal (%s)', async (_label, error, expectedText) => {
    vi.mocked(sendFriendRequest).mockRejectedValue(error);
    const onClose = vi.fn();
    const user = userEvent.setup({ delay: null });
    renderModal(onClose);

    await user.type(screen.getByRole('textbox', { name: 'Имя игрока (displayName)' }), 'Bob');
    await user.click(screen.getByRole('button', { name: 'Отправить заявку' }));

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toBe(expectedText);
    expect(screen.getByRole('dialog', { name: 'Добавить друга' })).toBeTruthy();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('clears previous success or action error when a new submit fails validation', async () => {
    vi.mocked(sendFriendRequest)
      .mockRejectedValueOnce(new Error('network fail'))
      .mockResolvedValueOnce({ request: createRequest() });
    const user = userEvent.setup({ delay: null });
    renderModal();
    const input = screen.getByRole('textbox', { name: 'Имя игрока (displayName)' }) as HTMLInputElement;
    const submit = screen.getByRole('button', { name: 'Отправить заявку' });

    await user.type(input, 'Bob');
    await user.click(submit);
    await screen.findByRole('alert');

    await user.clear(input);
    await user.click(submit);
    expect(screen.getByRole('alert').textContent).toBe('Введите имя игрока от 1 до 30 символов.');
    expect(screen.queryByText('Не удалось выполнить действие. Попробуйте ещё раз.')).toBeNull();

    await user.type(input, 'Bob');
    await user.click(submit);
    await screen.findByRole('status');

    await user.click(submit);
    expect(screen.getByRole('alert').textContent).toBe('Введите имя игрока от 1 до 30 символов.');
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('closes on Escape, close buttons and backdrop click but not dialog click', async () => {
    const user = userEvent.setup({ delay: null });
    const onClose = vi.fn();
    renderModal(onClose);

    await user.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(1);

    const closeButtons = screen.getAllByRole('button', { name: 'Закрыть' });
    expect(closeButtons).toHaveLength(2);
    await user.click(closeButtons[0]);
    expect(onClose).toHaveBeenCalledTimes(2);
    await user.click(closeButtons[1]);
    expect(onClose).toHaveBeenCalledTimes(3);

    await user.click(screen.getByRole('dialog', { name: 'Добавить друга' }));
    expect(onClose).toHaveBeenCalledTimes(3);

    const backdrop = document.querySelector('.modal');
    expect(backdrop).not.toBeNull();
    fireEvent.click(backdrop as Element);
    expect(onClose).toHaveBeenCalledTimes(4);
  });

  it('restores focus to the trigger element after modal closes', async () => {
    const user = userEvent.setup({ delay: null });
    render(<TriggerHarness />, { wrapper: Wrapper });

    await user.click(screen.getByRole('button', { name: 'Добавить друга' }));
    expect(screen.getByRole('dialog', { name: 'Добавить друга' })).toBeTruthy();

    await user.keyboard('{Escape}');

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Добавить друга' }));
  });
});
