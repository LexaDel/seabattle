import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { DifficultyCard } from './DifficultyCard';

describe('DifficultyCard', () => {
  it('renders title, description and badge', () => {
    render(
      <DifficultyCard value="easy" title="Легко" description="Для тренировки" icon={<span>🎯</span>} badge="Новичок" />,
    );

    expect(screen.getByRole('button', { name: /Легко/ })).toBeTruthy();
    expect(screen.getByText('Для тренировки')).toBeTruthy();
    expect(screen.getByText('Новичок')).toBeTruthy();
  });

  it('calls onChoose with value', async () => {
    const user = userEvent.setup();
    const onChoose = vi.fn();

    render(
      <DifficultyCard
        value="medium"
        title="Средне"
        description="Интересный бой"
        icon={<span>⚔️</span>}
        onChoose={onChoose}
      />,
    );

    await user.click(screen.getByRole('button', { name: /Средне/ }));

    expect(onChoose).toHaveBeenCalledWith('medium');
  });

  it('supports disabled state', async () => {
    const user = userEvent.setup();
    const onChoose = vi.fn();

    render(
      <DifficultyCard
        value="hard"
        title="Сложно"
        description="Скоро"
        icon={<span>🔥</span>}
        disabled
        onChoose={onChoose}
      />,
    );

    const button = screen.getByRole('button', { name: /Сложно/ }) as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    await user.click(button);
    expect(onChoose).not.toHaveBeenCalled();
  });
});
