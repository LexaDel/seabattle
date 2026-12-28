import type { BackfillCheckpointState } from './model.js';

export function prepareStartCheckpoint(
  existingCheckpoint: BackfillCheckpointState | null,
  input: {
    jobName: string;
    batchSize: number;
    restart: boolean;
    startedAt: Date;
  },
): BackfillCheckpointState {
  const { jobName, batchSize, restart, startedAt } = input;

  if (restart || !existingCheckpoint) {
    return {
      jobName,
      cursor: null,
      status: 'RUNNING',
      batchSize,
      processed: 0,
      skipped: 0,
      conflicts: 0,
      startedAt,
      finishedAt: null,
      lastError: null,
    };
  }

  return {
    ...existingCheckpoint,
    status: 'RUNNING',
    batchSize,
    startedAt: existingCheckpoint.startedAt ?? startedAt,
    finishedAt: null,
    lastError: null,
  };
}
