import { fireEvent, render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { makeCell } from '../../../../test/factories';
import { Row } from './Row';

describe('Row', () => {
  it('renders one cell per model', () => {
    const { container } = render(<Row cells={[makeCell({ y: 0 }), makeCell({ y: 1 })]} />);

    expect(container.firstElementChild?.className).toBe('row');
    expect(container.querySelectorAll('.cell')).toHaveLength(2);
  });

  it('passes the click handler and coordinates to a cell', () => {
    const onCellClick = vi.fn();
    const { container } = render(<Row cells={[makeCell({ x: 2, y: 5 })]} onCellClick={onCellClick} />);

    fireEvent.click(container.querySelector('.cell') as Element);

    expect(onCellClick).toHaveBeenCalledWith(2, 5);
  });
});
