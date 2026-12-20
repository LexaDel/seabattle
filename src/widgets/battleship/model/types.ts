import type { RowView } from '@/entities/field';
import type { PlayerInfoView } from '@/entities/player';

export type BattleShipStatus = 'IN_PROGRESS' | 'FINISHED' | 'FORFEITED';

export interface BattleShipPlayerView extends PlayerInfoView {
  id: string;
  field?: RowView[];
}

export interface BattleShipGameView {
  status: BattleShipStatus;
  currentTurnPlayerId: string | null;
  winnerId: string | null;
  players: BattleShipPlayerView[];
  field: RowView[];
  ownField?: RowView[];
  enemyField?: RowView[];
}
