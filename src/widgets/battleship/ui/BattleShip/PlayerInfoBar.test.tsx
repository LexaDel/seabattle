import type { ReactNode } from 'react';

import { I18nTestProvider } from '@/test/authTestUtils';
import { fireEvent, screen } from '@testing-library/react';
import { render as rtlRender } from '@testing-library/react';
const render = (ui: ReactNode) =>
  rtlRender(ui, {
    wrapper: ({ children }: { children: ReactNode }) => <I18nTestProvider>{children}</I18nTestProvider>,
  });
import { describe, expect, it, vi } from 'vitest';

import { PlayerInfoBar } from './PlayerInfoBar';

const players = [
  { id: 'player-1', name: 'Alice' },
  { id: 'player-2', name: 'Bob' },
];

describe('PlayerInfoBar', () => {
  it('renders player names and reserves the turn slot for both players', () => {
    const { container } = render(
      <PlayerInfoBar players={players} activePlayerId="player-1" turnOwner="player" onInfoClick={vi.fn()} />,
    );

    expect(screen.getByText('Alice')).toBeTruthy();
    expect(screen.getByText('Bob')).toBeTruthy();

    const slots = container.querySelectorAll('.battle-players-bar__turn');
    expect(slots).toHaveLength(2);
    expect(slots[0].querySelector('.ui-turn-indicator--dot')).toBeTruthy();
    expect(slots[1].querySelector('.ui-turn-indicator')).toBeNull();
    expect(container.querySelector('.battle-players-bar__player--active')?.textContent).toContain('Alice');
  });

  it('moves the indicator when the active player changes', () => {
    const { container, rerender } = render(
      <PlayerInfoBar players={players} activePlayerId="player-1" turnOwner="player" onInfoClick={vi.fn()} />,
    );

    rerender(<PlayerInfoBar players={players} activePlayerId="player-2" turnOwner="enemy" onInfoClick={vi.fn()} />);

    const slots = container.querySelectorAll('.battle-players-bar__turn');
    expect(slots[0].querySelector('.ui-turn-indicator')).toBeNull();
    expect(slots[1].querySelector('.ui-turn-indicator--dot')).toBeTruthy();
    expect(slots[1].querySelector('.ui-turn-indicator--enemy')).toBeTruthy();
    expect(container.querySelector('.battle-players-bar__player--active')?.textContent).toContain('Bob');
  });

  it('renders a separate info button for each player', () => {
    const onInfoClick = vi.fn();
    render(<PlayerInfoBar players={players} activePlayerId="player-1" turnOwner="player" onInfoClick={onInfoClick} />);

    const aliceButton = screen.getByRole('button', { name: 'Статистика игрока Alice' });
    const bobButton = screen.getByRole('button', { name: 'Статистика игрока Bob' });

    expect(aliceButton.getAttribute('aria-haspopup')).toBe('dialog');
    expect(bobButton.getAttribute('aria-haspopup')).toBe('dialog');

    fireEvent.click(aliceButton);
    fireEvent.click(bobButton);
    expect(onInfoClick.mock.calls).toEqual([['player-1'], ['player-2']]);
  });
});
