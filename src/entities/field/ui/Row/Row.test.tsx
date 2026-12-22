import { makeCell } from '@/test/factories';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { Row } from './Row';

describe('Row', () => {
  it('renders one cell per model', () => {
    const { container } = render(<Row cells={[makeCell({ y: 0 }), makeCell({ y: 1 })]} />);

    expect(container.firstElementChild?.className).toBe('row');
    expect(container.querySelectorAll('.cell')).toHaveLength(2);
  });

  it('passes the click handler and coordinates to an interactive cell', () => {
    const onCellClick = vi.fn();
    render(<Row cells={[makeCell({ x: 2, y: 5 })]} onCellClick={onCellClick} />);

    fireEvent.click(screen.getByRole('button', { name: 'Клетка Е3' }));

    expect(onCellClick).toHaveBeenCalledWith(2, 5);
  });

  it('renders non-interactive cells without buttons when no handler is provided', () => {
    render(<Row cells={[makeCell({ x: 0, y: 0 })]} />);

    expect(screen.queryByRole('button')).toBeNull();
  });

  it('applies preview state to matching cells', () => {
    const { container } = render(
      <Row
        cells={[makeCell({ x: 0, y: 0 }), makeCell({ x: 1, y: 0 })]}
        preview={{ cells: [{ x: 1, y: 0 }], valid: false }}
      />,
    );

    const cells = container.querySelectorAll('.cell');
    expect(cells[0].className).not.toContain('cell--preview');
    expect(cells[1].className).toContain('cell--preview-invalid');
  });

  it('passes hover coordinates from cells', () => {
    const onCellHover = vi.fn();
    render(<Row cells={[makeCell({ x: 2, y: 5 })]} onCellClick={vi.fn()} onCellHover={onCellHover} />);

    fireEvent.mouseEnter(screen.getByRole('button', { name: 'Клетка Е3' }));

    expect(onCellHover).toHaveBeenCalledWith(2, 5);
  });
});
