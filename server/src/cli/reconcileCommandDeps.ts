import { PrismaPg } from '@prisma/adapter-pg';

import type { ReconcileCommandDeps } from './model.js';

import { PrismaClient } from '../generated/prisma/client.js';
import { createPrismaReconciliationSource } from '../services/backfill/index.js';

export function createReconcileCommandDeps(): ReconcileCommandDeps {
  return {
    env: process.env,
    createRunner: (databaseUrl) => {
      const adapter = new PrismaPg({ connectionString: databaseUrl });
      const client = new PrismaClient({ adapter });

      return {
        source: createPrismaReconciliationSource(client),
        disconnect: () => client.$disconnect(),
      };
    },
    stdout: (text) => process.stdout.write(text),
    stderr: (text) => process.stderr.write(text),
  };
}
