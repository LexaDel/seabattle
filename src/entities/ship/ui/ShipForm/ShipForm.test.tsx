import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { ShipForm } from './ShipForm';

describe('ShipForm', () => {
  it('renders one star per deck', () => {
    const { container } = render(<ShipForm size={4} />);

    expect(container.firstElementChild?.className).toBe('ship4');
    expect(container.firstElementChild?.textContent).toBe('****');
  });

  it('renders a single deck ship', () => {
    const { container } = render(<ShipForm size={1} />);

    expect(container.firstElementChild?.className).toBe('ship1');
    expect(container.firstElementChild?.textContent).toBe('*');
  });
});
