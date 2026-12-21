import type { RowView } from '@/entities/field';

import type { BattleShipGameView } from './types';

export interface BattleShipStatusStats {
  hits: number;
  misses: number;
  shots: number;
  accuracy: number | null;
}

const isHitState = (state: string): boolean => state === 'hit' || state === 'sunk';

export function countFieldHits(field: RowView[]): number {
  return field.reduce((total, row) => total + row.cells.filter((cell) => isHitState(cell.state)).length, 0);
}

export function getBattleStatusStats(
  gameView: BattleShipGameView,
  perspectivePlayerId?: string,
): BattleShipStatusStats {
  const { enemyField, players } = gameView;
  const currentPlayer = players.find((player) => player.id === perspectivePlayerId) ?? players[0];

  const hits = countFieldHits(enemyField);
  const misses = currentPlayer?.misses ?? 0;
  const shots = hits + misses;
  const accuracy = shots > 0 ? Math.round((100 * hits) / shots) : null;

  return { hits, misses, shots, accuracy };
}
