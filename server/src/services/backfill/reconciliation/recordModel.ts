import type { LegacyGameRecord } from '../../analytics/gameAudit/index.js';
import type { BackfillReconciliationSnapshot } from './model.js';

export interface ReconciliationGameRecord extends LegacyGameRecord {
  hasMatch: boolean;
}

export interface ReconciliationMatchParticipantRecord {
  userId: string;
  side: 'PLAYER1' | 'PLAYER2';
  result: 'WIN' | 'LOSS';
  shots: number | null;
  hits: number | null;
  misses: number | null;
  ratingEligible: boolean;
  ratingBefore: number | null;
  ratingAfter: number | null;
  ratingDelta: number | null;
  finishedAt: Date;
  hasShots: boolean;
  hasShipStats: boolean;
  hasBoards: boolean;
  hasRating: boolean;
  shipStatSizes: number[];
  snapshot: {
    fieldOwnerSide: 'PLAYER1' | 'PLAYER2';
    schemaVersion: number;
  } | null;
}

export interface ReconciliationRatingChangeRecord {
  userId: string;
  before: number;
  delta: number;
  after: number;
}

export interface ReconciliationMatchRecord {
  id: string;
  gameId: string;
  mode: 'ONLINE';
  status: 'FINISHED' | 'FORFEITED';
  startedAt: Date | null;
  finishedAt: Date;
  durationSec: number | null;
  dataVersion: number;
  source: 'LIVE' | 'BACKFILL';
  game: LegacyGameRecord | null;
  participants: ReconciliationMatchParticipantRecord[];
  ratingChanges: ReconciliationRatingChangeRecord[];
}

export interface ReconciliationUserRecord {
  id: string;
  wins: number;
  losses: number;
}

export interface ReconciliationBatchSource {
  readGamesBatch: (cursor: string | null, limit: number) => Promise<ReconciliationGameRecord[]>;
  readMatchesBatch: (cursor: string | null, limit: number) => Promise<ReconciliationMatchRecord[]>;
  readUsersBatch: (cursor: string | null, limit: number) => Promise<ReconciliationUserRecord[]>;
}

export interface BackfillReconciliationOptions {
  batchSize?: number;
  now?: Date;
}

export interface ReconciliationAccumulator {
  addGame: (game: ReconciliationGameRecord) => void;
  addMatch: (match: ReconciliationMatchRecord) => void;
  addUser: (user: ReconciliationUserRecord) => void;
  toSnapshot: (generatedAt: Date) => BackfillReconciliationSnapshot;
}
