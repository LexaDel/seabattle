// Core of one backup run (independent of pg/HTTP for unit testing with injected dependencies).
const {
  buildBackupBundle,
  verifyBackupBundle,
  formatBackupFileName,
  isManagedBackupFileName,
  sha256Hex,
} = require('./backupBundle.cjs');
const { performRetention } = require('./yandexDisk.cjs');

/**
 * @param {{
 *   exportTables: () => Promise<{ tableFiles: Array<{ table: string, buffer: Buffer, rowCount: number }>, postgresVersion: string | null }>,
 *   yandexClient: any | null,
 *   config: { folderPath?: string, keepCount?: number, commitSha?: string | null, dryRun?: boolean, fileNameOverride?: string },
 *   logger?: (msg: string) => void,
 *   now?: () => Date
 * }} deps
 */
async function runContainerBackupCore(deps) {
  const startedAtMs = Date.now();
  const now = deps.now || (() => new Date());
  const createdAt = now();
  const folderPath = deps.config.folderPath || 'disk:/seabattle-backups';
  const keepCount = deps.config.keepCount === undefined ? 5 : Number(deps.config.keepCount);
  if (!Number.isInteger(keepCount) || keepCount < 1) {
    throw new Error('BACKUP_KEEP_COUNT must be a positive integer');
  }
  const dryRun = Boolean(deps.config.dryRun);

  // 1. Read-only DB export (implemented via injected exportTables; caller runs it inside READ ONLY transaction).
  const exported = await deps.exportTables();
  if (!Array.isArray(exported.tableFiles) || exported.tableFiles.length === 0) {
    throw new Error('exportTables returned no tables');
  }

  // 2. Build ZIP bundle and verify it immediately.
  const bundle = buildBackupBundle(exported.tableFiles, {
    createdAt,
    commitSha: deps.config.commitSha || null,
    postgresVersion: exported.postgresVersion || null,
  });
  const check = verifyBackupBundle(bundle.zipBuffer);

  if (dryRun || !deps.yandexClient) {
    return {
      ok: true,
      dryRun: true,
      fileName: deps.config.fileNameOverride || formatBackupFileName(createdAt),
      sizeBytes: bundle.sizeBytes,
      sha256: bundle.sha256,
      md5: bundle.md5,
      tableCount: check.tableCount,
      totalRows: check.totalRows,
      deletedNames: [],
      keptNames: [],
      durationMs: Date.now() - startedAtMs,
    };
  }

  const fileName = deps.config.fileNameOverride || formatBackupFileName(createdAt);
  const diskPath = `${folderPath.replace(/\/+$/, '')}/${fileName}`;

  // 3. Upload to Yandex Disk and verify metadata (size + md5 if present).
  await deps.yandexClient.ensureFolder(folderPath);
  await deps.yandexClient.uploadZipArchive(diskPath, bundle.zipBuffer);

  // 4. Download back and verify byte-for-byte SHA-256 + internal manifest/SHA-256 BEFORE any deletion.
  const downloaded = await deps.yandexClient.downloadFileBuffer(diskPath);
  if (sha256Hex(downloaded) !== bundle.sha256) {
    throw new Error('Round-trip SHA-256 verification failed: uploaded archive bytes differ after re-download');
  }
  verifyBackupBundle(downloaded);

  // 5. Only after verified upload run retention (keep newest 5 managed archives, permanently).
  const retention = await performRetention({
    client: deps.yandexClient,
    folderPath,
    keepCount,
  });

  // 6. Post-retention verification: uploaded archive is retained and managed count <= keepCount.
  const afterItems = await deps.yandexClient.listFolderItems(folderPath);
  const managedAfter = afterItems.filter((i) => i && i.type === 'file' && isManagedBackupFileName(i.name));
  if (!managedAfter.some((i) => i.name === fileName)) {
    throw new Error('Uploaded archive is missing from Yandex Disk after retention');
  }
  if (managedAfter.length > keepCount) {
    throw new Error(
      `Retention did not converge: ${managedAfter.length} managed archives still present (keep ${keepCount})`,
    );
  }

  return {
    ok: true,
    dryRun: false,
    folderPath,
    fileName,
    diskPath,
    sizeBytes: bundle.sizeBytes,
    sha256: bundle.sha256,
    md5: bundle.md5,
    tableCount: check.tableCount,
    totalRows: check.totalRows,
    tables: check.manifest.tables.map((t) => ({ table: t.table, rowCount: t.rowCount })),
    keptNames: retention.keptNames,
    deletedNames: retention.deletedNames,
    durationMs: Date.now() - startedAtMs,
  };
}

module.exports = { runContainerBackupCore };
