import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { BoardSection } from './BoardSection';

const field = [
  {
    x: 0,
    cells: [{ x: 0, y: 0, state: 'empty', ship: -1, highlight: false }],
  },
];

describe('BoardSection', () => {
  it('renders title and field', () => {
    render(<BoardSection title="Ваше поле" playerID="own" field={field} />);

    expect(screen.getByText('Ваше поле')).toBeTruthy();
    expect(document.querySelectorAll('.cell')).toHaveLength(1);
  });

  it('passes click handler to field cells', () => {
    const onCellClick = vi.fn();
    render(<BoardSection title="Поле соперника" playerID="enemy" field={field} onCellClick={onCellClick} />);

    screen.getByRole('button', { name: 'Клетка А1' }).click();

    expect(onCellClick).toHaveBeenCalledWith(0, 0);
  });
});
