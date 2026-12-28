import type { LegacyGameRecord } from '../../analytics/gameAudit/index.js';
import type { ExistingMatchRecord, LegacyMatchPlan } from '../plan/index.js';

export type BackfillCheckpointStatus = 'IDLE' | 'RUNNING' | 'COMPLETED' | 'FAILED';

export interface BackfillCheckpointState {
  jobName: string;
  cursor: string | null;
  status: BackfillCheckpointStatus;
  batchSize: number;
  processed: number;
  skipped: number;
  conflicts: number;
  startedAt: Date | null;
  finishedAt: Date | null;
  lastError: string | null;
}

export interface BackfillTransaction {
  fetchGamesBatch: (cursor: string | null, limit: number) => Promise<LegacyGameRecord[]>;
  findMatchesByGameIds: (gameIds: string[]) => Promise<ExistingMatchRecord[]>;
  createLegacyMatch: (plan: LegacyMatchPlan) => Promise<void>;
  saveCheckpoint: (checkpoint: BackfillCheckpointState) => Promise<void>;
}

export interface BackfillStore {
  getCheckpoint: (jobName: string) => Promise<BackfillCheckpointState | null>;
  saveCheckpoint: (checkpoint: BackfillCheckpointState) => Promise<void>;
  runBatchTransaction: <T>(operation: (tx: BackfillTransaction) => Promise<T>) => Promise<T>;
}

export interface BackfillBatchReport {
  batchNumber: number;
  games: number;
  processed: number;
  skipped: number;
  conflicts: number;
  reasons: Record<string, number>;
  cursor: string | null;
  startedAt: string;
  finishedAt: string;
  durationMs: number;
}

export interface BackfillRunOptions {
  jobName?: string;
  batchSize?: number;
  maxRetries?: number;
  retryDelayMs?: number;
  restart?: boolean;
  maxBatches?: number;
  shouldStop?: () => boolean;
  now?: () => Date;
  sleep?: (ms: number) => Promise<void>;
  onBatch?: (batch: BackfillBatchReport) => void;
}

export interface BackfillRunReport {
  jobName: string;
  generatedAt: string;
  readOnly: false;
  status: BackfillCheckpointStatus;
  stopped: boolean;
  startedAt: string;
  durationMs: number;
  retries: number;
  checkpoint: BackfillCheckpointState;
  totals: {
    batches: number;
    games: number;
    processed: number;
    skipped: number;
    conflicts: number;
    reasons: Record<string, number>;
  };
  batches: BackfillBatchReport[];
}

export type BatchTransactionResult =
  | {
      empty: true;
      checkpoint: BackfillCheckpointState;
      batch: null;
      reasons: Record<string, number>;
    }
  | {
      empty: false;
      checkpoint: BackfillCheckpointState;
      batch: BackfillBatchReport;
      reasons: Record<string, number>;
    };
