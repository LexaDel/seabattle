// Orchestration of one scheduled backup run: Railway job service execution + temp Yandex token injection + guaranteed cleanup.
import { enumVal } from './railwayGraphql.mjs';

/**
 * Static tiny startCommand for the Railway `db-backup-job` service.
 * Code is copied into image at /app/scripts/backup via `COPY scripts/backup ./scripts/backup` in server/Dockerfile.
 * No per-run secrets are embedded in startCommand; per-run values go through skipDeploys variable upserts.
 */
export const BACKUP_CONTAINER_START_COMMAND =
  "sh -c 'cd /app/scripts/backup && node containerWorker.cjs; rc=$?; echo SEABACKUP_DONE_RC=$rc; sleep 2; exit $rc'";

function findLastLineWith(lines, marker) {
  for (let i = lines.length - 1; i >= 0; i -= 1) {
    const idx = lines[i].indexOf(marker);
    if (idx >= 0) return lines[i].slice(idx);
  }
  return null;
}

/**
 * @param {{
 *   railway: any,
 *   config: {
 *     projectId: string, environmentId: string, serverServiceId: string, serviceName: string, repo: string,
 *     commitSha: string, folderPath?: string, keepCount?: number | string, timeoutMs?: number
 *   },
 *   yandexToken?: string | null,
 *   dryRun?: boolean,
 *   logger?: (msg: string) => void,
 *   sleepImpl?: (ms: number) => Promise<void>
 * }} params
 */
export async function runBackupJob({ railway, config, yandexToken, dryRun = false, logger, sleepImpl }) {
  const log = logger || (() => {});
  const sleep = sleepImpl || railway.sleep || ((ms) => new Promise((r) => setTimeout(r, ms)));
  const keepCount = Number(config.keepCount || 5);
  if (!Number.isInteger(keepCount) || keepCount < 1) throw new Error('keepCount must be a positive integer');

  const services = await railway.listProjectServices(config.projectId);
  let service = services.find((s) => s.name === config.serviceName);
  if (!service) {
    log(`Service ${config.serviceName} not found — creating from ${config.repo}...`);
    service = await railway.createRepoService({
      projectId: config.projectId,
      environmentId: config.environmentId,
      name: config.serviceName,
      repo: config.repo,
      branch: 'master',
    });
  }
  const serviceId = service.id;

  let tokenInjected = false;
  try {
    // 1. Ensure DATABASE_URL on job service points to server internal URL (skipDeploys: true — no auto deploy).
    const serverDbUrl = await railway.getServiceDatabaseUrl(
      config.projectId,
      config.environmentId,
      config.serverServiceId,
    );
    const host = new URL(serverDbUrl).hostname;
    if (host !== 'postgres.railway.internal') {
      throw new Error(`Unexpected server DATABASE_URL host (${host}) — expected postgres.railway.internal`);
    }
    await railway.upsertVariables({
      projectId: config.projectId,
      environmentId: config.environmentId,
      serviceId,
      variables: { DATABASE_URL: serverDbUrl },
    });

    // 2. Per-run variables (also skipDeploys: true).
    const runVars = {
      SEABACKUP_COMMIT_SHA: String(config.commitSha || ''),
      BACKUP_KEEP_COUNT: String(keepCount),
      BACKUP_YANDEX_FOLDER: String(config.folderPath || 'disk:/seabattle-backups'),
      BACKUP_DRY_RUN: dryRun ? '1' : '0',
    };
    if (!dryRun) {
      if (!yandexToken) throw new Error('YANDEX_DISK_TOKEN is required for non-dry-run backup');
      runVars.YANDEX_DISK_TOKEN = yandexToken;
      tokenInjected = true;
    }
    await railway.upsertVariables({
      projectId: config.projectId,
      environmentId: config.environmentId,
      serviceId,
      variables: runVars,
    });

    // 3. Start deployment exactly once (avoid serviceInstanceUpdate + deployV2 double-run trap).
    const startCommand = BACKUP_CONTAINER_START_COMMAND;
    const current = await railway.getInstance(serviceId, config.environmentId);
    const needsUpdate =
      !current ||
      current.startCommand !== startCommand ||
      current.healthcheckPath !== null ||
      current.restartPolicyType !== 'NEVER' ||
      current.dockerfilePath !== 'server/Dockerfile' ||
      current.numReplicas !== 1;

    let deploymentId;
    if (needsUpdate) {
      const beforeIds = new Set((await railway.listDeployments(serviceId, config.environmentId, 20)).map((d) => d.id));
      await railway.updateInstance({
        serviceId,
        environmentId: config.environmentId,
        input: {
          builder: enumVal('RAILPACK'),
          dockerfilePath: 'server/Dockerfile',
          startCommand,
          healthcheckPath: null,
          restartPolicyType: enumVal('NEVER'),
          numReplicas: 1,
          preDeployCommand: [],
          cronSchedule: null,
        },
      });
      // serviceInstanceUpdate itself creates a deployment — find that new deployment and monitor ONLY it.
      for (let i = 0; i < 30; i += 1) {
        const after = await railway.listDeployments(serviceId, config.environmentId, 20);
        const fresh = after.filter((d) => !beforeIds.has(d.id));
        if (fresh.length > 0) {
          deploymentId = fresh[fresh.length - 1].id;
          for (const extra of fresh.slice(0, -1)) {
            try {
              await railway.stopDeployment(extra.id);
            } catch {}
          }
          break;
        }
        await sleep(3000);
      }
      if (!deploymentId) {
        throw new Error('serviceInstanceUpdate did not produce a new deployment within 90s');
      }
      log(`Instance updated; monitoring auto-created deployment ${deploymentId}`);
    } else {
      deploymentId = await railway.deployCommit({
        serviceId,
        environmentId: config.environmentId,
        commitSha: config.commitSha,
      });
      log(
        `Instance config unchanged; started deployment ${deploymentId} for commit ${String(config.commitSha).slice(0, 8)}`,
      );
    }

    // 4. Poll logs until shell completion marker appears.
    const logsStartIso = new Date(Date.now() - 30_000).toISOString();
    const timeoutMs = Number(config.timeoutMs || 12 * 60 * 1000);
    const t0 = Date.now();
    let lastLoggedBucket = -1;

    while (Date.now() - t0 < timeoutMs) {
      await sleep(5000);
      const lines = await railway.getLogMessages(deploymentId, logsStartIso);
      const doneLine = findLastLineWith(lines, 'SEABACKUP_DONE_RC=');
      if (doneLine) {
        const m = doneLine.match(/SEABACKUP_DONE_RC=(\d+)/);
        const rc = m ? Number(m[1]) : 999;
        await sleep(1000);
        const finalLines = await railway.getLogMessages(deploymentId, logsStartIso);
        const resultLine = findLastLineWith(finalLines, 'SEABACKUP_RESULT ');
        const errLine = findLastLineWith(finalLines, 'SEABACKUP_ERROR ');

        if (rc !== 0 || errLine || !resultLine) {
          let detail = errLine ? errLine.slice('SEABACKUP_ERROR '.length) : '(no SEABACKUP_ERROR line)';
          if (!errLine) {
            const tail = finalLines
              .filter((l) => !l.includes('SEABACKUP_'))
              .slice(-10)
              .map((l) => l.slice(0, 200))
              .join(' | ');
            detail += `; tail: ${tail}`;
          }
          throw new Error(`Railway backup container failed (rc=${rc}): ${detail}`);
        }
        const result = JSON.parse(resultLine.slice('SEABACKUP_RESULT '.length).trim());
        if (result.ok !== true) throw new Error('Backup result JSON had ok != true');
        if (!dryRun) {
          if (typeof result.sha256 !== 'string' || result.sha256.length !== 64) {
            throw new Error('Backup result has invalid sha256');
          }
          if (!Array.isArray(result.deletedNames) || !Array.isArray(result.keptNames)) {
            throw new Error('Backup result missing retention lists');
          }
          if (result.keptNames.length > keepCount) {
            throw new Error(`Expected keptNames <= ${keepCount}, got ${result.keptNames.length}`);
          }
        }
        log(`Backup job finished successfully on deployment ${deploymentId}`);
        return { deploymentId, serviceId, result };
      }
      const sec = Math.floor((Date.now() - t0) / 1000 / 20);
      if (sec !== lastLoggedBucket) {
        lastLoggedBucket = sec;
        const status = await railway.getDeploymentStatus(deploymentId);
        log(`[waiting ${Math.round((Date.now() - t0) / 1000)}s] deployment status=${status}, logLines=${lines.length}`);
      }
    }
    throw new Error(`Timed out after ${timeoutMs}ms waiting for backup container to finish`);
  } finally {
    // Always remove temporary YANDEX_DISK_TOKEN and BACKUP_DRY_RUN from Railway job service variables.
    try {
      if (
        await railway.hasVariable({
          projectId: config.projectId,
          environmentId: config.environmentId,
          serviceId,
          name: 'YANDEX_DISK_TOKEN',
        })
      ) {
        await railway.deleteVariable({
          projectId: config.projectId,
          environmentId: config.environmentId,
          serviceId,
          name: 'YANDEX_DISK_TOKEN',
        });
      }
      if (
        await railway.hasVariable({
          projectId: config.projectId,
          environmentId: config.environmentId,
          serviceId,
          name: 'BACKUP_DRY_RUN',
        })
      ) {
        await railway.deleteVariable({
          projectId: config.projectId,
          environmentId: config.environmentId,
          serviceId,
          name: 'BACKUP_DRY_RUN',
        });
      }
      const tokenStillThere = await railway.hasVariable({
        projectId: config.projectId,
        environmentId: config.environmentId,
        serviceId,
        name: 'YANDEX_DISK_TOKEN',
      });
      log(
        `Temporary variables cleanup verified: YANDEX_DISK_TOKEN present on Railway job service = ${tokenStillThere}`,
      );
    } catch (cleanupErr) {
      log(`WARNING: failed to clean temporary Railway variables: ${cleanupErr.message}`);
      throw cleanupErr;
    }
  }
}
