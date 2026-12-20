import type { BattleShipGameView } from './types';

import { getBattleStatusStats } from './getBattleStatusStats';

export function useBattleStatusStats(gameView: BattleShipGameView, perspectivePlayerId?: string) {
  return getBattleStatusStats(gameView, perspectivePlayerId);
}
