import { I18nTestProvider } from '@/test/authTestUtils';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { FriendInviteErrorAlert } from './index';

describe('FriendInviteErrorAlert', () => {
  it('renders localized message in role=alert and calls onRetry', async () => {
    const onRetry = vi.fn();
    const user = userEvent.setup();

    render(
      <I18nTestProvider>
        <FriendInviteErrorAlert messageKey="friends.error.rateLimited" onRetry={onRetry} />
      </I18nTestProvider>,
    );

    const alert = screen.getByRole('alert');
    expect(alert.textContent).toContain('Слишком много действий. Попробуйте позже.');
    await user.click(screen.getByRole('button', { name: 'Повторить' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});
