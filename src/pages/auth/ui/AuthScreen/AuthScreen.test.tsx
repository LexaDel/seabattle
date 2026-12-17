import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { AuthScreen } from './AuthScreen';

describe('AuthScreen', () => {
  it('explains the upcoming auth flow and returns to the main menu', async () => {
    const user = userEvent.setup();
    const onBack = vi.fn();
    render(<AuthScreen onBack={onBack} />);

    expect(screen.getByRole('heading', { name: 'Вход и регистрация' })).toBeTruthy();
    expect(screen.getByText('Формы входа и регистрации появятся на следующем шаге.')).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'На главную' }));

    expect(onBack).toHaveBeenCalledTimes(1);
  });
});
