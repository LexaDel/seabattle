import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';

import { PrismaClient } from '../src/generated/prisma/client.js';
import {
  createPrismaReconciliationSource,
  DEFAULT_BACKFILL_BATCH_SIZE,
  runBackfillReconciliation,
  sanitizeBackfillError,
  validateBackfillBatchSize,
} from '../src/services/backfill/index.js';

const DEFAULT_DATABASE_URL = 'postgresql://seabattle:seabattle@localhost:5432/seabattle';

async function main(): Promise<void> {
  const databaseUrl = process.env.DATABASE_URL ?? DEFAULT_DATABASE_URL;
  const batchSize = parseBatchSize(process.env.RECONCILE_BATCH_SIZE ?? process.env.BACKFILL_BATCH_SIZE);
  const adapter = new PrismaPg({ connectionString: databaseUrl });
  const client = new PrismaClient({ adapter });

  try {
    const report = await runBackfillReconciliation(createPrismaReconciliationSource(client), {
      batchSize,
    });

    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);

    if (!report.ok) {
      process.exitCode = 1;
    }
  } finally {
    await client.$disconnect();
  }
}

function parseBatchSize(value: string | undefined): number {
  if (value === undefined || value.trim() === '') {
    return DEFAULT_BACKFILL_BATCH_SIZE;
  }

  if (!/^\d+$/.test(value.trim())) {
    throw new RangeError('RECONCILE_BATCH_SIZE must be an integer between 1 and 10000');
  }

  try {
    return validateBackfillBatchSize(Number.parseInt(value, 10));
  } catch {
    throw new RangeError('RECONCILE_BATCH_SIZE must be an integer between 1 and 10000');
  }
}

void main().catch((error: unknown) => {
  const details = error instanceof RangeError ? error.message : sanitizeBackfillError(error);

  console.error('Backfill reconciliation failed:', details);
  process.exitCode = 2;
});
