import { ApiError } from '@/shared/api';
import { I18nTestProvider } from '@/test/authTestUtils';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { ExtendedStatsError } from './ExtendedStatsError';

describe('ExtendedStatsError', () => {
  it('renders mapped network message and calls onRetry from button', () => {
    const onRetry = vi.fn();
    render(
      <I18nTestProvider>
        <ExtendedStatsError error={new ApiError('Down', 0)} onRetry={onRetry} />
      </I18nTestProvider>,
    );

    expect(screen.getByRole('alert').textContent).toContain('Не удалось подключиться к серверу');
    fireEvent.click(screen.getByRole('button', { name: 'Повторить' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});
