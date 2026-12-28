// Entry executed inside the Railway job container (or locally for verification against a test PostgreSQL).
// Uses only Node built-ins, server's production `pg` and our sibling modules in the same folder.
const { Client } = require('pg');
const { BACKUP_TABLES, buildSelectSql } = require('./backupTables.cjs');
const { serializeRowsToJsonl } = require('./backupBundle.cjs');
const { createYandexDiskClient } = require('./yandexDisk.cjs');
const { runContainerBackupCore } = require('./executeBackupCore.cjs');

function sanitizeError(err) {
  let msg = err && err.message ? String(err.message) : String(err);
  msg = msg.replace(/postgres(ql)?:\/\/[^\s"']+/gi, '[db-url-hidden]');
  if (process.env.YANDEX_DISK_TOKEN) msg = msg.split(process.env.YANDEX_DISK_TOKEN).join('***');
  return msg.slice(0, 800);
}

async function exportFromPostgresReadOnly(databaseUrl, batchSize = 2000) {
  const pgClient = new Client({ connectionString: databaseUrl });
  await pgClient.connect();
  try {
    await pgClient.query('BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY');
    const roRes = await pgClient.query('SHOW transaction_read_only');
    const roRow = roRes.rows[0] || {};
    const roValue = roRow.transaction_read_only || Object.values(roRow)[0];
    if (roValue !== 'on') throw new Error('Transaction is not READ ONLY');

    const versionRes = await pgClient.query('SELECT version() AS v');
    const postgresVersion = (versionRes.rows[0] && versionRes.rows[0].v) || null;

    const tableFiles = [];
    for (const spec of BACKUP_TABLES) {
      const buffers = [];
      let rowCount = 0;
      let lastPk = null;
      for (;;) {
        const sql = buildSelectSql(spec, lastPk !== null);
        const params = lastPk === null ? [batchSize] : [lastPk, batchSize];
        const res = await pgClient.query(sql, params);
        if (res.rows.length > 0) {
          buffers.push(serializeRowsToJsonl(res.rows));
          rowCount += res.rows.length;
          lastPk = res.rows[res.rows.length - 1][spec.pk];
        }
        if (res.rows.length < batchSize) break;
      }
      tableFiles.push({ table: spec.table, rowCount, buffer: Buffer.concat(buffers) });
    }

    await pgClient.query('COMMIT');
    return { tableFiles, postgresVersion };
  } catch (err) {
    try {
      await pgClient.query('ROLLBACK');
    } catch {}
    throw err;
  } finally {
    await pgClient.end();
  }
}

async function main() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) throw new Error('DATABASE_URL is not set');
  const dryRun = process.env.BACKUP_DRY_RUN === '1' || process.env.BACKUP_DRY_RUN === 'true';
  const yandexToken = process.env.YANDEX_DISK_TOKEN || null;
  if (!dryRun && !yandexToken) throw new Error('YANDEX_DISK_TOKEN is not set for non-dry-run backup');

  const exported = await exportFromPostgresReadOnly(databaseUrl);

  const yandexClient = dryRun
    ? null
    : createYandexDiskClient({
        token: yandexToken,
        baseUrl: process.env.YANDEX_BASE_URL || undefined,
      });

  return runContainerBackupCore({
    exportTables: async () => exported,
    yandexClient,
    config: {
      folderPath: process.env.BACKUP_YANDEX_FOLDER || 'disk:/seabattle-backups',
      keepCount: process.env.BACKUP_KEEP_COUNT === undefined ? 5 : Number(process.env.BACKUP_KEEP_COUNT),
      commitSha: process.env.SEABACKUP_COMMIT_SHA || null,
      dryRun,
    },
  });
}

if (require.main === module) {
  main()
    .then((result) => {
      process.stdout.write(`SEABACKUP_RESULT ${JSON.stringify(result)}\n`);
    })
    .catch((err) => {
      process.stdout.write(`SEABACKUP_ERROR ${JSON.stringify({ ok: false, message: sanitizeError(err) })}\n`);
      process.exit(1);
    });
}

module.exports = { main, exportFromPostgresReadOnly, sanitizeError };
