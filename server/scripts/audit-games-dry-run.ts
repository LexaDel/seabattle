import 'dotenv/config';
import { Pool } from 'pg';

import { assertKnownStatus, type LegacyGameRecord } from '../src/services/analytics/gameAudit/index.js';
import {
  runBackfillDryRun,
  sanitizeBackfillError,
  validateBackfillBatchSize,
  type LegacyGameBatchSource,
} from '../src/services/backfill/index.js';

const DEFAULT_DATABASE_URL = 'postgresql://seabattle:seabattle@localhost:5432/seabattle';
const DEFAULT_BATCH_SIZE = 1000;

interface GameRow {
  id: string;
  status: string;
  player1_id: string;
  player2_id: string | null;
  winner_id: string | null;
  started_at: Date | null;
  finished_at: Date | null;
}

async function main(): Promise<void> {
  const databaseUrl = process.env.DATABASE_URL ?? DEFAULT_DATABASE_URL;
  const batchSize = parseBatchSize(process.env.AUDIT_BATCH_SIZE);
  const pool = new Pool({ connectionString: databaseUrl });

  try {
    const client = await pool.connect();

    try {
      await client.query('SET default_transaction_read_only = on');

      const source: LegacyGameBatchSource = {
        async readBatch(cursor, limit) {
          const result = await client.query<GameRow>(
            `SELECT id, status, player1_id, player2_id, winner_id, started_at, finished_at
               FROM games
              WHERE id > $1
              ORDER BY id ASC
              LIMIT $2`,
            [cursor ?? '', limit],
          );

          return result.rows.map(toRecord);
        },
      };
      const report = await runBackfillDryRun(source, { batchSize });

      process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
    } finally {
      client.release();
    }
  } finally {
    await pool.end();
  }
}

function toRecord(row: GameRow): LegacyGameRecord {
  if (!assertKnownStatus(row.status)) {
    throw new Error(`Unexpected game status: ${row.status}`);
  }

  return {
    id: row.id,
    status: row.status,
    player1Id: row.player1_id,
    player2Id: row.player2_id,
    winnerId: row.winner_id,
    startedAt: row.started_at,
    finishedAt: row.finished_at,
  };
}

function parseBatchSize(value: string | undefined): number {
  const normalized = value?.trim();
  const message = 'AUDIT_BATCH_SIZE must be an integer between 1 and 10000';

  if (!normalized) {
    return DEFAULT_BATCH_SIZE;
  }

  if (!/^\d+$/.test(normalized)) {
    throw new RangeError(message);
  }

  try {
    return validateBackfillBatchSize(Number.parseInt(normalized, 10));
  } catch {
    throw new RangeError(message);
  }
}

void main().catch((error: unknown) => {
  const details = error instanceof RangeError ? error.message : sanitizeBackfillError(error);

  console.error('Dry-run game audit failed:', details);
  process.exitCode = 1;
});
