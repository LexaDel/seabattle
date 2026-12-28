import { Pool } from 'pg';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { LegacyGameRecord } from '../services/analytics/gameAudit/index.js';
import type { GameAuditCommandDeps, PgPoolLike, PgQueryClientLike } from './model.js';

import { runGameAuditCommand } from './gameAuditCommand.js';
import { createGameAuditCommandDeps } from './gameAuditCommandDeps.js';
import { createPgGameAuditSource } from './pgGameAuditSource.js';

vi.mock('pg', () => ({
  Pool: vi.fn(),
}));

function row(id: string, overrides: Record<string, unknown> = {}) {
  return {
    id,
    status: 'FINISHED',
    player1_id: 'p1',
    player2_id: 'p2',
    winner_id: 'p1',
    started_at: new Date('2026-12-01T10:00:00.000Z'),
    finished_at: new Date('2026-12-01T10:05:00.000Z'),
    ...overrides,
  };
}

function legacyRecord(id: string): LegacyGameRecord {
  return {
    id,
    status: 'FINISHED',
    player1Id: 'p1',
    player2Id: 'p2',
    winnerId: 'p1',
    startedAt: new Date('2026-12-01T10:00:00.000Z'),
    finishedAt: new Date('2026-12-01T10:05:00.000Z'),
  };
}

function commandHarness(env: Record<string, string | undefined> = {}) {
  const stdout: string[] = [];
  const stderr: string[] = [];
  const close = vi.fn(async () => {});
  const readBatch = vi.fn(async (cursor: string | null, _limit: number) =>
    cursor === null ? [legacyRecord('g1')] : [],
  );
  const openSession = vi.fn(async () => ({
    source: { readBatch },
    close,
  }));
  const deps: GameAuditCommandDeps = {
    env,
    openSession,
    stdout: (text) => {
      stdout.push(text);
    },
    stderr: (text) => {
      stderr.push(text);
    },
  };

  return { deps, stdout, stderr, close, readBatch, openSession };
}

describe('runGameAuditCommand', () => {
  it('opens a read-only session and prints a read-only JSON report', async () => {
    const h = commandHarness({ AUDIT_BATCH_SIZE: '50' });

    expect(await runGameAuditCommand(h.deps)).toBe(0);
    expect(h.openSession).toHaveBeenCalledWith('postgresql://seabattle:seabattle@localhost:5432/seabattle');
    expect(h.readBatch).toHaveBeenCalledWith(null, 50);
    const report = JSON.parse(h.stdout.join('')) as { readOnly: boolean; totals: { games: number } };
    expect(report).toMatchObject({ readOnly: true, totals: { games: 1 } });
    expect(h.close).toHaveBeenCalledTimes(1);
  });

  it('rejects invalid AUDIT_BATCH_SIZE with exit 1 before opening a session', async () => {
    for (const value of ['0', '-1', '10001', '1.5', 'abc']) {
      const h = commandHarness({ AUDIT_BATCH_SIZE: value });
      expect(await runGameAuditCommand(h.deps)).toBe(1);
      expect(h.openSession).not.toHaveBeenCalled();
      expect(h.stderr.join('')).toBe(
        'Dry-run game audit failed: AUDIT_BATCH_SIZE must be an integer between 1 and 10000\n',
      );
    }

    const blank = commandHarness({ AUDIT_BATCH_SIZE: '   ' });
    expect(await runGameAuditCommand(blank.deps)).toBe(0);
    expect(blank.readBatch).toHaveBeenCalledWith(null, 1000);
  });

  it('returns 1 with sanitized errors on session failure and still closes an open session', async () => {
    const openFail = commandHarness({ DATABASE_URL: 'postgresql://custom/db' });
    openFail.deps.openSession = vi.fn(async () => {
      throw Object.assign(new Error('secret url'), { name: 'PgError', code: 'ECONNREFUSED' });
    });
    expect(await runGameAuditCommand(openFail.deps)).toBe(1);
    expect(openFail.stderr.join('')).toBe('Dry-run game audit failed: PgError (ECONNREFUSED)\n');

    const readFail = commandHarness();
    readFail.deps.openSession = vi.fn(async () => ({
      source: {
        readBatch: vi.fn(async () => {
          throw new Error('private SQL detail');
        }),
      },
      close: readFail.close,
    }));
    expect(await runGameAuditCommand(readFail.deps)).toBe(1);
    expect(readFail.close).toHaveBeenCalledTimes(1);
    expect(readFail.stderr.join('')).toBe('Dry-run game audit failed: Error\n');

    const closeFail = commandHarness();
    closeFail.close.mockRejectedValueOnce(new Error('close fail'));
    expect(await runGameAuditCommand(closeFail.deps)).toBe(1);
  });
});

describe('createPgGameAuditSource', () => {
  it('queries by PK cursor and maps snake_case rows to LegacyGameRecord', async () => {
    const query = vi.fn(async () => ({
      rows: [
        row('g1'),
        row('g2', { status: 'PENDING', player2_id: null, winner_id: null, started_at: null, finished_at: null }),
      ],
    }));
    const client: PgQueryClientLike = { query, release: vi.fn() };
    const source = createPgGameAuditSource(client);

    const first = await source.readBatch(null, 100);
    expect(query).toHaveBeenNthCalledWith(1, expect.stringContaining('WHERE id > $1'), ['', 100]);
    expect(first[0]).toMatchObject({
      id: 'g1',
      status: 'FINISHED',
      player1Id: 'p1',
      player2Id: 'p2',
      winnerId: 'p1',
    });
    expect(first[1]).toMatchObject({ player2Id: null, winnerId: null, startedAt: null, finishedAt: null });

    await source.readBatch('g1', 5);
    expect(query).toHaveBeenNthCalledWith(2, expect.any(String), ['g1', 5]);
  });

  it('throws on an unknown game status row', async () => {
    const client: PgQueryClientLike = {
      query: vi.fn(async () => ({ rows: [row('bad', { status: 'WEIRD' })] })),
      release: vi.fn(),
    };

    await expect(createPgGameAuditSource(client).readBatch(null, 10)).rejects.toThrow('Unexpected game status: WEIRD');
  });
});

function mockPool(overrides: Partial<{ connectError: Error; setError: Error; endError: Error }> = {}) {
  const query = vi
    .fn()
    .mockResolvedValueOnce({ rows: [] })
    .mockResolvedValue({ rows: [row('g1')] });

  if (overrides.setError) {
    query.mockReset().mockRejectedValueOnce(overrides.setError);
  }

  const client = {
    query,
    release: vi.fn(),
  };
  const pool = {
    connect: overrides.connectError
      ? vi.fn(async () => Promise.reject(overrides.connectError))
      : vi.fn(async () => client),
    end: overrides.endError ? vi.fn(async () => Promise.reject(overrides.endError)) : vi.fn(async () => {}),
  };

  return { pool, client };
}

describe('createGameAuditCommandDeps', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.mocked(Pool).mockReset();
  });

  it('sets read-only mode, delegates batch reads, and releases client and pool on close', async () => {
    const { pool, client } = mockPool();
    const poolFactory = vi.fn(() => pool as unknown as PgPoolLike);
    const stdoutSpy = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
    const stderrSpy = vi.spyOn(process.stderr, 'write').mockImplementation(() => true);

    const deps = createGameAuditCommandDeps(poolFactory);
    const session = await deps.openSession('postgresql://example/db');

    expect(poolFactory).toHaveBeenCalledWith('postgresql://example/db');
    expect(client.query.mock.calls[0]?.[0]).toBe('SET default_transaction_read_only = on');
    const games = await session.source.readBatch(null, 10);
    expect(games).toHaveLength(1);
    expect(games[0]?.id).toBe('g1');

    await session.close();
    expect(client.release).toHaveBeenCalledTimes(1);
    expect(pool.end).toHaveBeenCalledTimes(1);

    deps.stdout('x');
    deps.stderr('y');
    expect(stdoutSpy).toHaveBeenCalledWith('x');
    expect(stderrSpy).toHaveBeenCalledWith('y');
  });

  it('ends the pool on connect/SET failures, ignoring secondary pool.end errors, and rethrows original error', async () => {
    const connectFail = mockPool({ connectError: new Error('connect failed') });
    await expect(
      createGameAuditCommandDeps(() => connectFail.pool as unknown as PgPoolLike).openSession('u'),
    ).rejects.toThrow('connect failed');
    expect(connectFail.pool.end).toHaveBeenCalledTimes(1);

    const endAlsoFails = mockPool({ connectError: new Error('original error'), endError: new Error('end failed') });
    await expect(
      createGameAuditCommandDeps(() => endAlsoFails.pool as unknown as PgPoolLike).openSession('u'),
    ).rejects.toThrow('original error');

    const setFails = mockPool({ setError: new Error('set failed') });
    await expect(
      createGameAuditCommandDeps(() => setFails.pool as unknown as PgPoolLike).openSession('u'),
    ).rejects.toThrow('set failed');
    expect(setFails.client.release).toHaveBeenCalledTimes(1);
    expect(setFails.pool.end).toHaveBeenCalledTimes(1);
  });

  it('uses the default pg Pool factory with mocked Pool and works end-to-end', async () => {
    const { pool, client } = mockPool();
    vi.mocked(Pool).mockImplementation(function MockPool() {
      return pool as unknown as Pool;
    } as unknown as typeof Pool);

    const deps = createGameAuditCommandDeps();
    const session = await deps.openSession('postgresql://mocked/db');

    expect(Pool).toHaveBeenCalledWith({ connectionString: 'postgresql://mocked/db' });
    expect(await session.source.readBatch(null, 5)).toHaveLength(1);
    await session.close();
    expect(client.release).toHaveBeenCalledTimes(1);
  });
});
