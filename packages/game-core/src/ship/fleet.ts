import type { PlayerInfo } from '../player/player';

export interface FleetShipInfo {
  id: number;
  size: number;
  health: number;
}

/**
 * Builds a full fleet snapshot for a player from the remaining ships map and
 * the ship ids still present on the player's field. Sunk ships are removed
 * from `PlayerInfo.ships`, so the field supplies their size and id.
 */
export function collectPlayerFleetShips(player: PlayerInfo): FleetShipInfo[] {
  const fieldSizes = new Map<number, number>();

  for (const row of player.field) {
    for (const cell of row.cells) {
      if (cell.ship < 0) continue;

      fieldSizes.set(cell.ship, (fieldSizes.get(cell.ship) ?? 0) + 1);
    }
  }

  const shipIds = new Set<number>([...fieldSizes.keys(), ...player.ships.keys()]);
  const ships: FleetShipInfo[] = [];

  for (const id of shipIds) {
    const ship = player.ships.get(id);
    const size = ship?.getSize() ?? fieldSizes.get(id) ?? 0;

    if (size <= 0) continue;

    ships.push({
      id,
      size,
      health: ship?.getHealth() ?? 0,
    });
  }

  // oxlint-disable-next-line unicorn/no-array-sort -- toSorted requires lib.es2023; project target is lower
  return ships.slice().sort((a, b) => b.size - a.size || a.id - b.id);
}
