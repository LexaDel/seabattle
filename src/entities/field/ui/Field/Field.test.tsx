import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { createField } from '../..';
import { Field } from './Field';

describe('Field', () => {
  it('renders the default player class and all rows and cells', () => {
    const { container } = render(<Field field={createField(3)} />);

    expect(container.firstElementChild?.className).toBe('seabattle-field player-bot');
    expect(container.querySelectorAll('.row')).toHaveLength(3);
    expect(container.querySelectorAll('.cell')).toHaveLength(9);
  });

  it('uses the provided player id in the class name', () => {
    const { container } = render(<Field playerID="Alice" field={createField(1)} />);

    expect(container.firstElementChild?.className).toBe('seabattle-field player-Alice');
  });

  it('passes clicks with coordinates to the handler', () => {
    const onCellClick = vi.fn();
    render(<Field field={createField(3)} onCellClick={onCellClick} />);

    fireEvent.click(screen.getByRole('button', { name: 'Клетка В2' }));

    expect(onCellClick).toHaveBeenCalledWith(1, 2);
  });

  it('does not throw on click without a handler', () => {
    const { container } = render(<Field field={createField(1)} />);

    expect(() => fireEvent.click(container.querySelector('.cell') as Element)).not.toThrow();
  });

  it('renders coordinate labels for rows and columns', () => {
    const { container } = render(<Field field={createField(3)} />);
    const coords = Array.from(container.querySelectorAll('.field-coord')).map((node) => node.textContent);

    expect(coords).toEqual(['', 'А', 'Б', 'В', '1', '2', '3']);
    expect(container.querySelectorAll('.field-coord[aria-hidden="true"]')).toHaveLength(7);
  });

  it('renders interactive cells as buttons when a click handler is provided', () => {
    render(<Field field={createField(2)} onCellClick={vi.fn()} />);

    expect(screen.getAllByRole('button')).toHaveLength(4);
    expect(screen.getByRole('button', { name: 'Клетка А1' }).className).toContain('cell--interactive');
  });

  it('renders non-interactive cells when no click handler is provided', () => {
    render(<Field field={createField(2)} />);

    expect(screen.queryAllByRole('button')).toHaveLength(0);
  });

  it('passes hover coordinates and preview state to cells', () => {
    const onCellHover = vi.fn();
    const { container } = render(
      <Field
        field={createField(3)}
        onCellClick={vi.fn()}
        onCellHover={onCellHover}
        preview={{ cells: [{ x: 1, y: 2 }], valid: true }}
      />,
    );

    fireEvent.mouseEnter(screen.getByRole('button', { name: 'Клетка В2' }));

    expect(onCellHover).toHaveBeenCalledWith(1, 2);
    expect(screen.getByRole('button', { name: 'Клетка В2' }).className).toContain('cell--preview-valid');
    expect(container.querySelectorAll('.cell--preview-valid')).toHaveLength(1);
  });

  it('renders empty field safely', () => {
    const { container } = render(<Field field={[]} />);

    expect(container.querySelectorAll('.row')).toHaveLength(0);
    expect(container.querySelectorAll('.field-coord--col')).toHaveLength(0);
  });

  it('falls back to numeric column label outside known letters', () => {
    const { container } = render(<Field field={createField(11)} />);

    const coords = Array.from(container.querySelectorAll('.field-coord--col')).map((node) => node.textContent);
    expect(coords[10]).toBe('11');
  });
});
