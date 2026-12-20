import { createPlayerGameView } from '@/test/onlineLobbyTestUtils';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { OnlineGame } from './OnlineGame';

describe('OnlineGame', () => {
  it('renders the server game view and forwards shots', async () => {
    const user = userEvent.setup();
    const onShot = vi.fn();
    const onBack = vi.fn();
    const view = createPlayerGameView();

    render(<OnlineGame view={view} currentUserId="user-1" onShot={onShot} onBack={onBack} />);

    expect(screen.getAllByText('Alice').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Bob').length).toBeGreaterThan(0);
    expect(screen.getByText('Вы: Alice')).toBeTruthy();
    expect(screen.getByText('Ваш ход')).toBeTruthy();
    expect(document.querySelectorAll('.cell')).toHaveLength(200);

    await user.click(document.querySelectorAll('.board-pair section')[1].querySelector('.cell') as HTMLElement);

    expect(onShot).toHaveBeenCalledWith(0, 0);

    await user.click(screen.getByRole('button', { name: '← На главную' }));
    expect(onBack).toHaveBeenCalledTimes(1);
  });
});
