import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { SelectionCard } from './SelectionCard';

describe('SelectionCard', () => {
  it('renders title, description and badge', () => {
    render(<SelectionCard icon="AI" title="Против компьютера" description="Игра с ИИ" badge="Офлайн" />);

    expect(screen.getByRole('button', { name: /Против компьютера/ })).toBeTruthy();
    expect(screen.getByText('Игра с ИИ')).toBeTruthy();
    expect(screen.getByText('Офлайн')).toBeTruthy();
  });

  it('supports content alignment', () => {
    render(<SelectionCard title="Центр" alignContent="center" />);

    expect(screen.getByRole('button', { name: 'Центр' }).className).toContain('ui-selection-card--center');
  });

  it('supports selected and disabled states', async () => {
    const onClick = vi.fn();
    const { rerender } = render(<SelectionCard title="Режим" selected onClick={onClick} />);

    const selected = screen.getByRole('button', { name: 'Режим' });
    expect(selected.getAttribute('aria-pressed')).toBe('true');
    expect(selected.className).toContain('ui-selection-card--selected');

    rerender(<SelectionCard title="Режим" disabled onClick={onClick} />);
    const disabled = screen.getByRole('button', { name: 'Режим' }) as HTMLButtonElement;
    expect(disabled.disabled).toBe(true);
    await userEvent.click(disabled);
    expect(onClick).not.toHaveBeenCalled();
  });
});
