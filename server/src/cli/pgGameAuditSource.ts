import type { LegacyGameRecord } from '../services/analytics/gameAudit/index.js';
import type { LegacyGameBatchSource } from '../services/backfill/index.js';
import type { PgGameRow, PgQueryClientLike } from './model.js';

import { assertKnownStatus } from '../services/analytics/gameAudit/index.js';

export function createPgGameAuditSource(client: PgQueryClientLike): LegacyGameBatchSource {
  return {
    readBatch: async (cursor, limit) => {
      const result = await client.query(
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
}

function toRecord(row: PgGameRow): LegacyGameRecord {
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
