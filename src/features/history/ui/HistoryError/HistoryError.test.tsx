import { ApiError } from '@/shared/api';
import { I18nTestProvider } from '@/test/authTestUtils';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { HistoryError } from './HistoryError';

describe('HistoryError', () => {
  it('shows a localized history error message and retries on click', async () => {
    const user = userEvent.setup({ delay: null });
    const onRetry = vi.fn();

    render(
      <I18nTestProvider>
        <HistoryError error={new ApiError('offline', 0)} onRetry={onRetry} />
      </I18nTestProvider>,
    );

    const alert = screen.getByRole('alert');
    expect(alert.textContent).toContain('Не удалось подключиться к серверу');

    await user.click(screen.getByRole('button', { name: 'Повторить' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});
