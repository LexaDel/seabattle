import type { RoomPlayerView } from '@seabattle/game-protocol';

import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { OnlinePlacementScreen } from './OnlinePlacementScreen';

const PLAYERS: RoomPlayerView[] = [
  { id: 'user-1', displayName: 'Alice', ready: true, connected: true },
  { id: 'user-2', displayName: 'Bob', ready: false, connected: true },
];

describe('OnlinePlacementScreen', () => {
  it('shows current authorized user displayName and fixed room participants without name editing', () => {
    render(<OnlinePlacementScreen players={PLAYERS} currentUserId="user-1" onReady={vi.fn()} />);

    expect(screen.getByText('Alice')).toBeTruthy();
    expect(screen.getByText('Bob')).toBeTruthy();
    expect(screen.getByText('Вы')).toBeTruthy();
    expect(screen.getByText('Соперник')).toBeTruthy();
    expect(screen.queryAllByRole('textbox')).toHaveLength(0);
  });

  it('renders the shared placement editor', () => {
    render(<OnlinePlacementScreen players={PLAYERS} currentUserId="user-2" onReady={vi.fn()} />);

    expect(screen.getByRole('heading', { name: 'Расстановка кораблей' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Авторасстановка' })).toBeTruthy();
  });
});
