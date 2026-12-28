#!/usr/bin/env node
// CLI entry for GitHub Actions (default full run) and local operator runs (--dry-run / --via-local-cli).
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { runBackupJob } from './backupRunner.mjs';
import { createHttpTransport, createCliTransport, createRailwayGateway } from './railwayGraphql.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const forceViaCli = args.includes('--via-local-cli');
const commitArg = args.find((a) => a.startsWith('--commit-sha='));

const projectId = process.env.RAILWAY_PROJECT_ID || 'df37ca18-f82f-43f5-a772-2e9b07ac2d88';
const environmentId = process.env.RAILWAY_ENVIRONMENT_ID || '7f1f7768-f18f-4662-86d5-c614c78692be';
const serverServiceId = process.env.RAILWAY_SERVER_SERVICE_ID || '142e8a4f-a10e-4fbf-b47d-e3ddfdf741cf';
const commitSha =
  (commitArg && commitArg.split('=')[1]) ||
  process.env.BACKUP_COMMIT_SHA ||
  process.env.GITHUB_SHA ||
  'ff6dde63d5f5b844efd9e65c44805d38d066a8f2';

async function main() {
  const railwayToken = process.env.RAILWAY_TOKEN || null;
  const yandexToken = process.env.YANDEX_DISK_TOKEN || null;

  let transport;
  if (railwayToken && !forceViaCli) {
    transport = createHttpTransport({ token: railwayToken });
  } else {
    const cliPath =
      process.env.RAILWAY_CLI_PATH ||
      'C:/Users/LEXADEL-PC/AppData/Roaming/npm/node_modules/@railway/cli/bin/railway.exe';
    transport = createCliTransport({ cliPath });
  }

  if (!dryRun && !yandexToken) {
    throw new Error(
      'Missing YANDEX_DISK_TOKEN secret. Add it in GitHub Settings -> Secrets and variables -> Actions (or pass --dry-run for a Railway-only backup verification).',
    );
  }

  const railway = createRailwayGateway({ transport });
  const out = await runBackupJob({
    railway,
    dryRun,
    yandexToken,
    config: {
      projectId,
      environmentId,
      serverServiceId,
      serviceName: process.env.BACKUP_SERVICE_NAME || 'db-backup-job',
      repo: process.env.BACKUP_REPO || 'LexaDel/seabattle',
      commitSha,
      folderPath: process.env.BACKUP_YANDEX_FOLDER || 'disk:/seabattle-backups',
      keepCount: process.env.BACKUP_KEEP_COUNT || '5',
      timeoutMs: 12 * 60 * 1000,
    },
    logger: (msg) => console.log(`[backup] ${msg}`),
  });

  console.log(`SEABACKUP_GITHUB_SUMMARY ${JSON.stringify({ dryRun, deploymentId: out.deploymentId, ...out.result })}`);
}

main().catch((err) => {
  console.error(`SEABACKUP_FAILED: ${err && err.message ? err.message : String(err)}`);
  process.exit(1);
});
