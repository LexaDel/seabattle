import type { LegacyGameCategory } from '../../analytics/gameAudit/index.js';
import type { BACKFILL_DATA_VERSION } from './constants.js';

export type BackfillMatchStatus = 'FINISHED' | 'FORFEITED';
export type BackfillSide = 'PLAYER1' | 'PLAYER2';
export type BackfillResult = 'WIN' | 'LOSS';

export interface LegacyMatchParticipantPlan {
  userId: string;
  side: BackfillSide;
  result: BackfillResult;
  shots: null;
  hits: null;
  misses: null;
  ratingEligible: false;
  ratingBefore: null;
  ratingAfter: null;
  ratingDelta: null;
  finishedAt: Date;
  hasShots: false;
  hasShipStats: false;
  hasBoards: false;
  hasRating: false;
}

export interface LegacyMatchPlan {
  gameId: string;
  mode: 'ONLINE';
  status: BackfillMatchStatus;
  startedAt: Date | null;
  finishedAt: Date;
  durationSec: number | null;
  dataVersion: typeof BACKFILL_DATA_VERSION;
  source: 'BACKFILL';
  participants: [LegacyMatchParticipantPlan, LegacyMatchParticipantPlan];
}

export interface LegacyGameRejection {
  gameId: string;
  category: Exclude<LegacyGameCategory, 'eligible'>;
  reasons: string[];
}

export type LegacyGameBackfillPlan =
  | {
      gameId: string;
      category: 'eligible';
      match: LegacyMatchPlan;
    }
  | LegacyGameRejection;

export interface ExistingMatchParticipant {
  userId: string;
  side: BackfillSide;
  result: BackfillResult;
}

export interface ExistingMatchRecord {
  id: string;
  gameId: string;
  mode: 'ONLINE';
  status: BackfillMatchStatus;
  source: 'LIVE' | 'BACKFILL';
  startedAt: Date | null;
  finishedAt: Date;
  durationSec: number | null;
  dataVersion: number;
  participants: ExistingMatchParticipant[];
}

export type ExistingMatchDecision =
  | {
      action: 'skip';
      reason: 'existing_live_match' | 'existing_backfill_match';
    }
  | {
      action: 'conflict';
      reasons: string[];
    };
