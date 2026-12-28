import { Pool } from 'pg';

import type { GameAuditCommandDeps, PgPoolLike, PgQueryClientLike } from './model.js';

import { createPgGameAuditSource } from './pgGameAuditSource.js';

export function createGameAuditCommandDeps(
  createPool: (connectionString: string) => PgPoolLike = defaultPoolFactory,
): GameAuditCommandDeps {
  return {
    env: process.env,
    openSession: async (databaseUrl) => {
      const pool = createPool(databaseUrl);
      let client: PgQueryClientLike | null = null;

      try {
        client = await pool.connect();
        await client.query('SET default_transaction_read_only = on');

        const sessionClient = client;
        const sessionPool = pool;

        return {
          source: createPgGameAuditSource(sessionClient),
          close: async () => {
            try {
              sessionClient.release();
            } finally {
              await sessionPool.end();
            }
          },
        };
      } catch (error) {
        client?.release();

        try {
          await pool.end();
        } catch {
          // The original session open error is more important.
        }

        throw error;
      }
    },
    stdout: (text) => process.stdout.write(text),
    stderr: (text) => process.stderr.write(text),
  };
}

function defaultPoolFactory(connectionString: string): PgPoolLike {
  const pool = new Pool({ connectionString });

  return {
    connect: async () => {
      const client = await pool.connect();
      const queryable = client as unknown as PgQueryClientLike;

      return {
        query: (text, params) => queryable.query(text, params),
        release: () => client.release(),
      };
    },
    end: () => pool.end(),
  };
}
