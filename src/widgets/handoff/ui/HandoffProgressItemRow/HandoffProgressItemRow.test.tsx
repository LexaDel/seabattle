import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { HandoffProgressItemRow } from './HandoffProgressItemRow';

describe('HandoffProgressItemRow', () => {
  it('renders done state', () => {
    render(<HandoffProgressItemRow item={{ label: 'Игрок 1 — флот готов', done: true }} />);

    const row = screen.getByText('Игрок 1 — флот готов').closest('.handoff__progress-item');
    expect(row?.className).toContain('handoff__progress-item--done');
    expect(row?.textContent).toContain('✓');
  });

  it('renders pending state', () => {
    render(<HandoffProgressItemRow item={{ label: 'Игрок 2 — расстановка кораблей', done: false }} />);

    const row = screen.getByText('Игрок 2 — расстановка кораблей').closest('.handoff__progress-item');
    expect(row?.className).not.toContain('handoff__progress-item--done');
    expect(row?.textContent).toContain('○');
  });
});
