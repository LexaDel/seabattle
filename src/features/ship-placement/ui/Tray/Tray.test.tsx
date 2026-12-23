import { Ship } from '@seabattle/game-core';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { Tray } from './Tray';

function makeShips() {
  return new Map<number, Ship>([
    [0, new Ship(4)],
    [1, new Ship(3)],
    [2, new Ship(3)],
    [3, new Ship(2)],
    [4, new Ship(2)],
    [5, new Ship(2)],
    [6, new Ship(1)],
    [7, new Ship(1)],
    [8, new Ship(1)],
    [9, new Ship(1)],
  ]);
}

describe('Tray', () => {
  it('renders fleet rows and selects an available ship', async () => {
    const user = userEvent.setup();
    const onSelectShip = vi.fn();
    const onShipPointerDown = vi.fn();
    const ships = makeShips();

    render(
      <Tray
        ships={ships}
        placedShipIds={new Set([0])}
        selectedShipId={null}
        onSelectShip={onSelectShip}
        onShipPointerDown={onShipPointerDown}
      />,
    );

    expect(screen.getByText('4-палубный')).toBeTruthy();
    expect(screen.getByText('3-палубный')).toBeTruthy();
    expect(screen.getByText('2-палубный')).toBeTruthy();
    expect(screen.getByText('1-палубный')).toBeTruthy();

    const fourDeck = screen.getByRole('button', { name: /4-палубный/ });
    expect((fourDeck as HTMLButtonElement).disabled).toBe(true);

    const threeDeck = screen.getByRole('button', { name: /3-палубный/ });
    await user.click(threeDeck);

    expect(onSelectShip).toHaveBeenCalledWith(1);
  });

  it('marks the selected group and keeps selected ship id', async () => {
    const user = userEvent.setup();
    const onSelectShip = vi.fn();
    const ships = makeShips();

    render(
      <Tray
        ships={ships}
        placedShipIds={new Set()}
        selectedShipId={1}
        onSelectShip={onSelectShip}
        onShipPointerDown={vi.fn()}
      />,
    );

    const threeDeck = screen.getByRole('button', { name: /3-палубный/ });
    expect(threeDeck.getAttribute('aria-pressed')).toBe('true');

    await user.click(threeDeck);
    expect(onSelectShip).toHaveBeenCalledWith(1);
  });
});
