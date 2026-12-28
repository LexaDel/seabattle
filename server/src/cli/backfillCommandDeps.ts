import { PrismaPg } from '@prisma/adapter-pg';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';

import type { BackfillCommandDeps } from './model.js';

import { PrismaClient } from '../generated/prisma/client.js';
import { createPrismaBackfillStore } from '../services/backfill/index.js';

export function createBackfillCommandDeps(): BackfillCommandDeps {
  return {
    env: process.env,
    createRunner: (databaseUrl) => {
      const adapter = new PrismaPg({ connectionString: databaseUrl });
      const client = new PrismaClient({ adapter });

      return {
        store: createPrismaBackfillStore(client),
        disconnect: () => client.$disconnect(),
      };
    },
    now: () => new Date(),
    sleep: (ms) => new Promise<void>((resolve) => setTimeout(resolve, ms)),
    addSignalListener: (signal, listener) => process.on(signal, listener),
    removeSignalListener: (signal, listener) => process.off(signal, listener),
    writeReportFile: async (filePath, content) => {
      await mkdir(dirname(filePath), { recursive: true });
      await writeFile(filePath, content, 'utf8');
    },
    stdout: (text) => process.stdout.write(text),
    stderr: (text) => process.stderr.write(text),
  };
}
