import type { GameAuditReport, LegacyGameRecord } from '../../analytics/gameAudit/index.js';

export interface LegacyGameBatchSource {
  readBatch: (cursor: string | null, limit: number) => Promise<LegacyGameRecord[]>;
}

export interface BackfillDryRunOptions {
  batchSize?: number;
  now?: Date;
  maxExamplesPerCategory?: number;
}

export interface BackfillDryRunReport extends GameAuditReport {
  batchSize: number;
  batchesProcessed: number;
  estimatedBatches: number;
}
