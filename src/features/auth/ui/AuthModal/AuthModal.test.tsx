import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { AuthModal } from './AuthModal';

describe('AuthModal', () => {
  it('closes with the close button', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();

    render(
      <AuthModal label="Тестовое окно" onClose={onClose}>
        <p>Содержимое</p>
      </AuthModal>,
    );

    expect(screen.getByRole('dialog', { name: 'Тестовое окно' })).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Закрыть' }));

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('closes on Escape', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();

    render(
      <AuthModal label="Тестовое окно" onClose={onClose}>
        <p>Содержимое</p>
      </AuthModal>,
    );

    await user.keyboard('{Escape}');

    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
