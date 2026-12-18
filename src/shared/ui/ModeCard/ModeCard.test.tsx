import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { ModeCard } from './ModeCard';

describe('ModeCard', () => {
  it('renders title, description and badge', () => {
    render(<ModeCard icon="AI" title="Против компьютера" description="Игра с ИИ" badge="Офлайн" />);

    expect(screen.getByRole('button', { name: /Против компьютера/ })).toBeTruthy();
    expect(screen.getByText('Игра с ИИ')).toBeTruthy();
    expect(screen.getByText('Офлайн')).toBeTruthy();
  });

  it('supports selected and disabled states', async () => {
    const onClick = vi.fn();
    const { rerender } = render(<ModeCard title="Режим" selected onClick={onClick} />);

    const selected = screen.getByRole('button', { name: 'Режим' });
    expect(selected.getAttribute('aria-pressed')).toBe('true');
    expect(selected.className).toContain('ui-mode-card--selected');

    rerender(<ModeCard title="Режим" disabled onClick={onClick} />);
    const disabled = screen.getByRole('button', { name: 'Режим' }) as HTMLButtonElement;
    expect(disabled.disabled).toBe(true);
    await userEvent.click(disabled);
    expect(onClick).not.toHaveBeenCalled();
  });
});
