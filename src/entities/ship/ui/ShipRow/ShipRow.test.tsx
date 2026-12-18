import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { ShipRow } from './ShipRow';

describe('ShipRow', () => {
  it('renders name, preview segments and count', () => {
    const { container } = render(<ShipRow name="Линкор" size={4} count={1} />);

    expect(screen.getByText('Линкор')).toBeTruthy();
    expect(screen.getByText('1')).toBeTruthy();
    expect(container.querySelectorAll('.ui-ship-row__seg')).toHaveLength(4);
  });

  it('supports placed state', () => {
    const { container } = render(<ShipRow name="Крейсер" size={3} placed count="✓" />);

    expect(container.firstElementChild?.className).toContain('ui-ship-row--placed');
  });
});
