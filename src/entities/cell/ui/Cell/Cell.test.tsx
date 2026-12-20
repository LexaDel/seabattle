import { makeCell } from '@/test/factories';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { CELL_STATE } from '../..';
import { Cell } from './Cell';

describe('Cell', () => {
  it('renders the cell state as a class', () => {
    const { container } = render(<Cell cell={makeCell({ state: CELL_STATE.SHIP })} />);

    expect(container.firstElementChild?.className).toBe('cell ship');
  });

  it('adds the highlight class when the cell is highlighted', () => {
    const { container } = render(<Cell cell={makeCell({ highlight: true })} />);

    expect(container.firstElementChild?.className).toBe('cell empty highlight');
  });

  it('passes its coordinates to the click handler', () => {
    const onCellClick = vi.fn();
    const { container } = render(<Cell cell={makeCell({ x: 3, y: 4 })} onCellClick={onCellClick} />);

    fireEvent.click(container.firstElementChild as Element);

    expect(onCellClick).toHaveBeenCalledWith(3, 4);
  });

  it('does not throw without a click handler', () => {
    const { container } = render(<Cell cell={makeCell()} />);

    expect(() => fireEvent.click(container.firstElementChild as Element)).not.toThrow();
  });

  it('renders an interactive cell as a button with an accessible label', () => {
    render(<Cell cell={makeCell({ x: 0, y: 0 })} onCellClick={vi.fn()} />);

    const button = screen.getByRole('button', { name: 'Клетка А1' });
    expect(button.className).toBe('cell empty cell--interactive');
  });

  it('does not fire click when disabled', () => {
    const onCellClick = vi.fn();
    render(<Cell cell={makeCell({ x: 1, y: 2 })} onCellClick={onCellClick} disabled />);

    const button = screen.getByRole('button', { name: 'Клетка Б3' });
    expect((button as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(button);

    expect(onCellClick).not.toHaveBeenCalled();
  });
});
