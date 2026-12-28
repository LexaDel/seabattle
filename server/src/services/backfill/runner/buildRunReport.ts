import type {
  BackfillBatchReport,
  BackfillCheckpointState,
  BackfillCheckpointStatus,
  BackfillRunReport,
} from './model.js';

export interface BuildRunReportInput {
  jobName: string;
  status: BackfillCheckpointStatus;
  stopped: boolean;
  checkpoint: BackfillCheckpointState;
  batches: BackfillBatchReport[];
  retries: number;
  reasons: Record<string, number>;
  startedAt: Date;
  generatedAt: Date;
}

export function buildRunReport(input: BuildRunReportInput): BackfillRunReport {
  const { jobName, status, stopped, checkpoint, batches, retries, reasons, startedAt, generatedAt } = input;

  return {
    jobName,
    generatedAt: generatedAt.toISOString(),
    readOnly: false,
    status,
    stopped,
    startedAt: startedAt.toISOString(),
    durationMs: Math.max(0, generatedAt.getTime() - startedAt.getTime()),
    retries,
    checkpoint: { ...checkpoint },
    totals: {
      batches: batches.length,
      games: batches.reduce((sum, batch) => sum + batch.games, 0),
      processed: batches.reduce((sum, batch) => sum + batch.processed, 0),
      skipped: batches.reduce((sum, batch) => sum + batch.skipped, 0),
      conflicts: batches.reduce((sum, batch) => sum + batch.conflicts, 0),
      reasons: { ...reasons },
    },
    batches,
  };
}
