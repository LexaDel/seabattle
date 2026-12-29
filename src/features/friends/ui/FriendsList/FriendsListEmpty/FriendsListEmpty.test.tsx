import { I18nTestProvider } from '@/test/authTestUtils';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { FriendsListEmpty } from './index';

describe('FriendsListEmpty', () => {
  it('renders empty text with or without add-friend button and exposes ref target', () => {
    const onAddFriend = vi.fn();
    const contentRef = { current: null as HTMLElement | null };

    const withButton = render(
      <I18nTestProvider>
        <FriendsListEmpty contentRef={contentRef} onAddFriend={onAddFriend} />
      </I18nTestProvider>,
    );

    expect(contentRef.current).toBe(document.querySelector('.friends-list--empty'));
    expect(screen.getByText('У вас пока нет друзей')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Добавить друга' })).toBeTruthy();
    withButton.unmount();

    render(
      <I18nTestProvider>
        <FriendsListEmpty />
      </I18nTestProvider>,
    );
    expect(screen.queryByRole('button', { name: 'Добавить друга' })).toBeNull();
  });

  it('triggers onAddFriend when button clicked', async () => {
    const onAddFriend = vi.fn();
    const user = userEvent.setup();
    render(
      <I18nTestProvider>
        <FriendsListEmpty onAddFriend={onAddFriend} />
      </I18nTestProvider>,
    );
    await user.click(screen.getByRole('button', { name: 'Добавить друга' }));
    expect(onAddFriend).toHaveBeenCalledTimes(1);
  });
});
