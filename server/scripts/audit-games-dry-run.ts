import 'dotenv/config';
import { Pool } from 'pg';

import {
  assertKnownStatus,
  createGameAuditAccumulator,
  type LegacyGameRecord,
} from '../src/services/analytics/gameAudit.js';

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
  const audit = createGameAuditAccumulator();

  let processed = 0;
  let lastId = '';

  try {
    const client = await pool.connect();

    try {
      await client.query('SET default_transaction_read_only = on');

      for (;;) {
        const result = await client.query<GameRow>(
          `SELECT id, status, player1_id, player2_id, winner_id, started_at, finished_at
             FROM games
            WHERE id > $1
            ORDER BY id ASC
            LIMIT $2`,
          [lastId, batchSize],
        );

        if (result.rows.length === 0) {
          break;
        }

        for (const row of result.rows) {
          audit.add(toRecord(row));
        }

        processed += result.rows.length;
        lastId = result.rows[result.rows.length - 1].id;

        if (result.rows.length < batchSize) {
          break;
        }
      }
    } finally {
      client.release();
    }
  } finally {
    await pool.end();
  }

  const report = audit.toReport({ generatedAt: new Date() });

  process.stdout.write(
    `${JSON.stringify({ ...report, batchesProcessed: Math.ceil(processed / batchSize) }, null, 2)}\n`,
  );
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
  const parsed = value ? Number.parseInt(value, 10) : DEFAULT_BATCH_SIZE;

  if (!Number.isInteger(parsed) || parsed < 1 || parsed > 10_000) {
    throw new Error('AUDIT_BATCH_SIZE must be an integer between 1 and 10000');
  }

  return parsed;
}

void main().catch((error: unknown) => {
  console.error('Dry-run game audit failed:', error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
