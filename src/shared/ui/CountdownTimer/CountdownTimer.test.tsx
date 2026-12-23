import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { CountdownTimer } from './CountdownTimer';

describe('CountdownTimer', () => {
  it('renders formatted time with an accessible timer label', () => {
    render(<CountdownTimer remainingSeconds={65} label="Осталось времени на расстановку" />);

    const timer = screen.getByRole('timer', { name: 'Осталось времени на расстановку' });
    expect(timer.textContent).toBe('01:05');
    expect(timer.getAttribute('aria-live')).toBeNull();
  });

  it('renders a separate unobtrusive status when provided', () => {
    render(
      <CountdownTimer
        remainingSeconds={0}
        label="Осталось времени на расстановку"
        status="Время вышло. Ожидаем ответ сервера."
      />,
    );

    expect(screen.getByRole('timer', { name: 'Осталось времени на расстановку' }).textContent).toBe('00:00');
    expect(screen.getByRole('status').textContent).toBe('Время вышло. Ожидаем ответ сервера.');
  });

  it('does not render a status element when status is absent', () => {
    render(<CountdownTimer remainingSeconds={10} label="Осталось времени на расстановку" />);

    expect(screen.queryByRole('status')).toBeNull();
  });
});
