import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { ModeCard } from './ModeCard';

describe('ModeCard', () => {
  it('renders title, description and badge', () => {
    render(
      <ModeCard
        value="vs_computer"
        title="Против компьютера"
        description="Игра с ИИ"
        icon={<span>🤖</span>}
        badge="ОФФЛАЙН"
      />,
    );

    expect(screen.getByRole('button', { name: /Против компьютера/ })).toBeTruthy();
    expect(screen.getByText('Игра с ИИ')).toBeTruthy();
    expect(screen.getByText('ОФФЛАЙН')).toBeTruthy();
  });

  it('calls onChoose with value', async () => {
    const user = userEvent.setup();
    const onChoose = vi.fn();

    render(
      <ModeCard
        value="vs_computer"
        title="Против компьютера"
        description="Игра с ИИ"
        icon={<span>🤖</span>}
        onChoose={onChoose}
      />,
    );

    await user.click(screen.getByRole('button', { name: /Против компьютера/ }));

    expect(onChoose).toHaveBeenCalledWith('vs_computer');
  });

  it('supports selected and disabled states', async () => {
    const user = userEvent.setup();
    const onChoose = vi.fn();
    const { rerender } = render(
      <ModeCard
        value="vs_computer"
        title="Против компьютера"
        description="Игра с ИИ"
        icon={<span>🤖</span>}
        selected
        onChoose={onChoose}
      />,
    );

    const selected = screen.getByRole('button', { name: /Против компьютера/ });
    expect(selected.getAttribute('aria-pressed')).toBe('true');

    rerender(
      <ModeCard
        value="vs_computer"
        title="Против компьютера"
        description="Игра с ИИ"
        icon={<span>🤖</span>}
        disabled
        onChoose={onChoose}
      />,
    );
    const disabled = screen.getByRole('button', { name: /Против компьютера/ }) as HTMLButtonElement;
    expect(disabled.disabled).toBe(true);
    await user.click(disabled);
    expect(onChoose).not.toHaveBeenCalled();
  });
});
