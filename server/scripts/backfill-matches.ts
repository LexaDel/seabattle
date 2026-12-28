import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';

import { PrismaClient } from '../src/generated/prisma/client.js';
import {
  createPrismaBackfillStore,
  DEFAULT_BACKFILL_BATCH_SIZE,
  DEFAULT_BACKFILL_JOB_NAME,
  DEFAULT_BACKFILL_MAX_RETRIES,
  DEFAULT_BACKFILL_RETRY_DELAY_MS,
  runBackfill,
  sanitizeBackfillError,
  validateBackfillBatchSize,
  validateBackfillMaxRetries,
  validateBackfillRetryDelayMs,
  validatePositiveInteger,
} from '../src/services/backfill/index.js';

const DEFAULT_DATABASE_URL = 'postgresql://seabattle:seabattle@localhost:5432/seabattle';

async function main(): Promise<void> {
  const databaseUrl = process.env.DATABASE_URL ?? DEFAULT_DATABASE_URL;
  const jobName = process.env.BACKFILL_JOB_NAME?.trim() || DEFAULT_BACKFILL_JOB_NAME;
  const batchSize = parseBatchSize(process.env.BACKFILL_BATCH_SIZE);
  const maxRetries = parseMaxRetries(process.env.BACKFILL_MAX_RETRIES);
  const retryDelayMs = parseRetryDelayMs(process.env.BACKFILL_RETRY_DELAY_MS);
  const maxBatches = parseOptionalPositiveInteger(process.env.BACKFILL_MAX_BATCHES, 'BACKFILL_MAX_BATCHES');
  const restart = parseBoolean(process.env.BACKFILL_RESTART, 'BACKFILL_RESTART');
  const reportPath = process.env.BACKFILL_REPORT_PATH?.trim() || null;
  const adapter = new PrismaPg({ connectionString: databaseUrl });
  const client = new PrismaClient({ adapter });
  let stopRequested = false;

  const requestStop = (): void => {
    stopRequested = true;
    console.error('[backfill] stop requested; finishing current batch before exit');
  };

  process.once('SIGINT', requestStop);
  process.once('SIGTERM', requestStop);

  try {
    const report = await runBackfill(createPrismaBackfillStore(client), {
      jobName,
      batchSize,
      maxRetries,
      retryDelayMs,
      maxBatches,
      restart,
      shouldStop: () => stopRequested,
      onBatch: (batch) => {
        console.error(
          `[backfill] batch=${batch.batchNumber} games=${batch.games} processed=${batch.processed} skipped=${batch.skipped} conflicts=${batch.conflicts} durationMs=${batch.durationMs}`,
        );
      },
    });

    if (reportPath) {
      await mkdir(dirname(reportPath), { recursive: true });
      await writeFile(reportPath, `${JSON.stringify(report, null, 2)}\n`, 'utf8');
    }

    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);

    if (report.status === 'FAILED') {
      process.exitCode = 1;
    }
  } finally {
    process.removeListener('SIGINT', requestStop);
    process.removeListener('SIGTERM', requestStop);
    await client.$disconnect();
  }
}

function parseBatchSize(value: string | undefined): number {
  return validateBackfillBatchSize(parseInteger(value, DEFAULT_BACKFILL_BATCH_SIZE, 'BACKFILL_BATCH_SIZE'));
}

function parseMaxRetries(value: string | undefined): number {
  return validateBackfillMaxRetries(parseInteger(value, DEFAULT_BACKFILL_MAX_RETRIES, 'BACKFILL_MAX_RETRIES'));
}

function parseRetryDelayMs(value: string | undefined): number {
  return validateBackfillRetryDelayMs(parseInteger(value, DEFAULT_BACKFILL_RETRY_DELAY_MS, 'BACKFILL_RETRY_DELAY_MS'));
}

function parseOptionalPositiveInteger(value: string | undefined, name: string): number | undefined {
  if (value === undefined || value.trim() === '') {
    return undefined;
  }

  return validatePositiveInteger(parseInteger(value, 1, name), name);
}

function parseInteger(value: string | undefined, fallback: number, name: string): number {
  if (value === undefined || value.trim() === '') {
    return fallback;
  }

  if (!/^-?\d+$/.test(value.trim())) {
    throw new RangeError(`${name} must be an integer`);
  }

  return Number.parseInt(value, 10);
}

function parseBoolean(value: string | undefined, name: string): boolean {
  if (value === undefined || value.trim() === '') {
    return false;
  }

  const normalized = value.trim().toLowerCase();

  if (normalized === '1' || normalized === 'true' || normalized === 'yes') {
    return true;
  }

  if (normalized === '0' || normalized === 'false' || normalized === 'no') {
    return false;
  }

  throw new RangeError(`${name} must be one of: 1, 0, true, false, yes, no`);
}

void main().catch((error: unknown) => {
  const details = error instanceof RangeError ? error.message : sanitizeBackfillError(error);

  console.error('Backfill failed:', details);
  process.exitCode = 1;
});
