#!/usr/bin/env node
// CLI entry for GitHub Actions (schedule / workflow_dispatch) and local operator runs.
import bundlePkg from './backupBundle.cjs';
import { runBackupJob } from './backupRunner.mjs';
import { createHttpTransport, createCliTransport, createRailwayGateway } from './railwayGraphql.mjs';
import { getMoscowDayStartUtcMs, hasManagedBackupSince } from './scheduleGuard.mjs';
import yandexPkg from './yandexDisk.cjs';

const { createYandexDiskClient } = yandexPkg;
const { isManagedBackupFileName } = bundlePkg;

const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const forceViaCli = args.includes('--via-local-cli');
const forceRun = args.includes('--force');
const commitArg = args.find((a) => a.startsWith('--commit-sha='));

const projectId = process.env.RAILWAY_PROJECT_ID || 'df37ca18-f82f-43f5-a772-2e9b07ac2d88';
const environmentId = process.env.RAILWAY_ENVIRONMENT_ID || '7f1f7768-f18f-4662-86d5-c614c78692be';
const serverServiceId = process.env.RAILWAY_SERVER_SERVICE_ID || '142e8a4f-a10e-4fbf-b47d-e3ddfdf741cf';
const folderPath = process.env.BACKUP_YANDEX_FOLDER || 'disk:/seabattle-backups';
const commitSha =
  (commitArg && commitArg.split('=')[1]) ||
  process.env.BACKUP_COMMIT_SHA ||
  process.env.GITHUB_SHA ||
  'ff6dde63d5f5b844efd9e65c44805d38d066a8f2';

async function main() {
  const railwayToken = process.env.RAILWAY_TOKEN || null;
  const yandexToken = process.env.YANDEX_DISK_TOKEN || null;

  if (!dryRun && !yandexToken) {
    throw new Error(
      'Missing YANDEX_DISK_TOKEN secret. Add it in GitHub Settings -> Secrets and variables -> Actions (or pass --dry-run for a Railway-only backup verification).',
    );
  }

  // Schedule guard: for scheduled triggers (including insurance runs later in the day), skip if today's
  // backup (created after 00:00 MSK) already exists. Manual workflow_dispatch / local runs always do a fresh backup.
  // Fail-open toward running backup: if guard check itself errors (network blip), proceed with backup rather than skip a day.
  const isScheduledEvent = process.env.GITHUB_EVENT_NAME === 'schedule' || args.includes('--scheduled');
  if (isScheduledEvent && !forceRun && !dryRun) {
    try {
      const yandexClient = createYandexDiskClient({ token: yandexToken });
      const items = await yandexClient.listFolderItems(folderPath);
      const dayStartUtcMs = getMoscowDayStartUtcMs(new Date());
      if (hasManagedBackupSince(items, dayStartUtcMs, isManagedBackupFileName)) {
        console.log(
          `[backup] Skipping scheduled run: fresh backup for today (Europe/Moscow day) already exists in ${folderPath}. No container started.`,
        );
        process.exit(0);
      }
      console.log('[backup] Scheduled guard: no archive from today (MSK) yet — running backup now.');
    } catch (err) {
      console.log(`[backup] Guard check failed (${err.message}) — proceeding with backup to avoid skipping a day.`);
    }
  }

  const transport =
    railwayToken && !forceViaCli
      ? createHttpTransport({ token: railwayToken })
      : createCliTransport({
          cliPath:
            process.env.RAILWAY_CLI_PATH ||
            'C:/Users/LEXADEL-PC/AppData/Roaming/npm/node_modules/@railway/cli/bin/railway.exe',
        });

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
      folderPath,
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
