import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { List } from './List';

describe('List', () => {
  it('renders both player count options', () => {
    render(<List value={1} onCountPlayerChange={vi.fn()} />);

    expect(screen.getByRole('button', { name: /1 игрок/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /2 игрока/ })).toBeTruthy();
  });

  it('reports the selected count', async () => {
    const onCountPlayerChange = vi.fn();
    const user = userEvent.setup();
    render(<List value={1} onCountPlayerChange={onCountPlayerChange} />);

    await user.click(screen.getByRole('button', { name: /2 игрока/ }));

    expect(onCountPlayerChange).toHaveBeenCalledWith(2);
  });
});
