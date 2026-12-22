import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { ShipRow } from './ShipRow';

describe('ShipRow', () => {
  it('renders name, preview segments and count as a button', () => {
    const { container } = render(<ShipRow name="Линкор" size={4} count={1} />);

    expect(screen.getByRole('button')).toBeTruthy();
    expect(screen.getByText('Линкор')).toBeTruthy();
    expect(screen.getByText('1')).toBeTruthy();
    expect(container.querySelectorAll('.ui-ship-row__seg')).toHaveLength(4);
  });

  it('supports placed state', () => {
    const { container } = render(<ShipRow name="Крейсер" size={3} placed count="✓" />);

    expect(container.firstElementChild?.className).toContain('ui-ship-row--placed');
    expect((screen.getByRole('button') as HTMLButtonElement).disabled).toBe(true);
  });

  it('exposes selection state and handles clicks', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(<ShipRow name="Линкор" size={4} count={1} selected onClick={onClick} />);

    const button = screen.getByRole('button');
    expect(button.getAttribute('aria-pressed')).toBe('true');

    await user.click(button);

    expect(onClick).toHaveBeenCalledTimes(1);
  });
});
