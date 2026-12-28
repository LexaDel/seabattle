import type { BackfillCheckpointStatus } from './model.js';

export const BACKFILL_CHECKPOINT_STATUSES: readonly BackfillCheckpointStatus[] = [
  'IDLE',
  'RUNNING',
  'COMPLETED',
  'FAILED',
];
