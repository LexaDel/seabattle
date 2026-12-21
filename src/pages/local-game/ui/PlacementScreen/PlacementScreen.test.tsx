import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { PlacementScreen } from './PlacementScreen';

describe('PlacementScreen', () => {
  it('renders placement screen and starts battle', async () => {
    const user = userEvent.setup();
    const onReady = vi.fn();

    render(<PlacementScreen onReady={onReady} />);

    expect(screen.getByRole('heading', { name: 'Расстановка кораблей' })).toBeTruthy();
    expect((screen.getByRole('button', { name: 'Авторасстановка' }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole('button', { name: 'Очистить' }) as HTMLButtonElement).disabled).toBe(true);

    await user.click(screen.getByRole('button', { name: 'Начать бой' }));

    expect(onReady).toHaveBeenCalledTimes(1);
  });
});
