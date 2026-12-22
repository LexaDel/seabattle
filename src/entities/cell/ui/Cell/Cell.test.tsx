import { makeCell } from '@/test/factories';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { CELL_STATE } from '../..';
import { Cell } from './Cell';

describe('Cell', () => {
  it('renders the cell state as a class', () => {
    const { container } = render(<Cell cell={makeCell({ state: CELL_STATE.SHIP })} showShips />);

    expect(container.firstElementChild?.className).toBe('cell ship');
  });

  it('hides ship state when ships are not shown', () => {
    const { container } = render(<Cell cell={makeCell({ state: CELL_STATE.SHIP, ship: 1 })} />);

    expect(container.firstElementChild?.className).toBe('cell empty');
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

    const button = screen.getByRole('button', { name: 'Клетка В2' });
    expect((button as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(button);

    expect(onCellClick).not.toHaveBeenCalled();
  });

  it('renders preview state classes', () => {
    const { container, rerender } = render(<Cell cell={makeCell()} preview="valid" />);

    expect(container.firstElementChild?.className).toContain('cell--preview-valid');

    rerender(<Cell cell={makeCell()} preview="invalid" />);

    expect(container.firstElementChild?.className).toContain('cell--preview-invalid');
  });

  it('reports hover and focus coordinates', () => {
    const onCellHover = vi.fn();
    render(<Cell cell={makeCell({ x: 2, y: 3 })} onCellClick={vi.fn()} onCellHover={onCellHover} />);

    const button = screen.getByRole('button', { name: 'Клетка Г3' });
    fireEvent.mouseEnter(button);
    fireEvent.focus(button);

    expect(onCellHover).toHaveBeenNthCalledWith(1, 2, 3);
    expect(onCellHover).toHaveBeenNthCalledWith(2, 2, 3);
  });

  it('exposes cell coordinates as data attributes', () => {
    render(<Cell cell={makeCell({ x: 4, y: 5 })} />);

    const cell = document.querySelector('.cell');
    expect(cell?.getAttribute('data-cell-x')).toBe('4');
    expect(cell?.getAttribute('data-cell-y')).toBe('5');
  });

  it('reports pointer down coordinates for interactive cells', () => {
    const onCellPointerDown = vi.fn();
    render(<Cell cell={makeCell({ x: 2, y: 3 })} onCellClick={vi.fn()} onCellPointerDown={onCellPointerDown} />);

    const button = screen.getByRole('button', { name: 'Клетка Г3' });
    fireEvent.pointerDown(button, { button: 0 });

    expect(onCellPointerDown).toHaveBeenCalledTimes(1);
    expect(onCellPointerDown.mock.calls[0]?.[1]).toBe(2);
    expect(onCellPointerDown.mock.calls[0]?.[2]).toBe(3);
  });

  it('does not report pointer down when disabled', () => {
    const onCellPointerDown = vi.fn();
    render(
      <Cell cell={makeCell({ x: 2, y: 3 })} onCellClick={vi.fn()} onCellPointerDown={onCellPointerDown} disabled />,
    );

    fireEvent.pointerDown(screen.getByRole('button', { name: 'Клетка Г3' }), { button: 0 });

    expect(onCellPointerDown).not.toHaveBeenCalled();
  });
});
