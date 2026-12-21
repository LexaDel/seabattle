import type { PlayerFleetView, PlayerShipView } from '@seabattle/game-protocol';

export const STANDARD_FLEET_SHIPS: PlayerShipView[] = [
  { id: 9, size: 4, sunk: false },
  { id: 7, size: 3, sunk: false },
  { id: 8, size: 3, sunk: false },
  { id: 4, size: 2, sunk: false },
  { id: 5, size: 2, sunk: false },
  { id: 6, size: 2, sunk: false },
  { id: 0, size: 1, sunk: false },
  { id: 1, size: 1, sunk: false },
  { id: 2, size: 1, sunk: false },
  { id: 3, size: 1, sunk: false },
];

export function createFleetView(overrides: Partial<PlayerFleetView> = {}): PlayerFleetView {
  const ships = (overrides.ships ?? STANDARD_FLEET_SHIPS).map((ship) => ({ ...ship }));
  const remaining = ships.filter((ship) => !ship.sunk).length;

  return {
    total: ships.length,
    remaining,
    ...overrides,
    ships,
  };
}

export function createHiddenFleetView(remaining = 10, total = 10): PlayerFleetView {
  return {
    total,
    remaining,
    ships: [],
  };
}
