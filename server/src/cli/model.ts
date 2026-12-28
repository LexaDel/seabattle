import type { BackfillStore, LegacyGameBatchSource, ReconciliationBatchSource } from '../services/backfill/index.js';

export type CliSignal = 'SIGINT' | 'SIGTERM';

export interface BackfillCommandRunner {
  store: BackfillStore;
  disconnect: () => Promise<void>;
}

export interface BackfillCommandDeps {
  env: Record<string, string | undefined>;
  createRunner: (databaseUrl: string) => BackfillCommandRunner;
  now: () => Date;
  sleep: (ms: number) => Promise<void>;
  addSignalListener: (signal: CliSignal, listener: () => void) => void;
  removeSignalListener: (signal: CliSignal, listener: () => void) => void;
  writeReportFile: (filePath: string, content: string) => Promise<void>;
  stdout: (text: string) => void;
  stderr: (text: string) => void;
}

export interface ReconcileCommandRunner {
  source: ReconciliationBatchSource;
  disconnect: () => Promise<void>;
}

export interface ReconcileCommandDeps {
  env: Record<string, string | undefined>;
  createRunner: (databaseUrl: string) => ReconcileCommandRunner;
  stdout: (text: string) => void;
  stderr: (text: string) => void;
}

export interface GameAuditSession {
  source: LegacyGameBatchSource;
  close: () => Promise<void>;
}

export interface GameAuditCommandDeps {
  env: Record<string, string | undefined>;
  openSession: (databaseUrl: string) => Promise<GameAuditSession>;
  stdout: (text: string) => void;
  stderr: (text: string) => void;
}

export interface PgGameRow {
  id: string;
  status: string;
  player1_id: string;
  player2_id: string | null;
  winner_id: string | null;
  started_at: Date | null;
  finished_at: Date | null;
}

export interface PgQueryClientLike {
  query: (text: string, params?: unknown[]) => Promise<{ rows: PgGameRow[] }>;
  release: () => void;
}

export interface PgPoolLike {
  connect: () => Promise<PgQueryClientLike>;
  end: () => Promise<void>;
}
