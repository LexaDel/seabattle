import { ApiError } from '@/shared/api';
import { I18nTestProvider } from '@/test/authTestUtils';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { RatingError } from './RatingError';

describe('RatingError', () => {
  it('renders mapped message in alert role and invokes retry', async () => {
    const user = userEvent.setup();
    const onRetry = vi.fn();

    render(
      <I18nTestProvider>
        <RatingError error={new ApiError('Forbidden', 403)} onRetry={onRetry} />
      </I18nTestProvider>,
    );

    expect(screen.getByRole('alert').textContent).toContain('Недостаточно прав для просмотра рейтинга.');
    await user.click(screen.getByRole('button', { name: 'Повторить' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});
