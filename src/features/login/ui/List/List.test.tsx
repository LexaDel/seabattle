import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { List } from './List';

describe('List', () => {
  it('renders both player count options', () => {
    render(<List onCountPlayerChange={vi.fn()} />);

    expect(screen.getByRole('option', { name: '1 игрок' })).toBeTruthy();
    expect(screen.getByRole('option', { name: '2 игрока' })).toBeTruthy();
  });

  it('reports the selected count as a number', async () => {
    const onCountPlayerChange = vi.fn();
    const user = userEvent.setup();
    render(<List onCountPlayerChange={onCountPlayerChange} />);

    await user.selectOptions(screen.getByRole('combobox'), '2');

    expect(onCountPlayerChange).toHaveBeenCalledWith(2);
  });
});
