// Backup bundle helpers: JSONL serialization, archive manifest with per-file SHA-256, self-verification.
const crypto = require('node:crypto');
const { createZipArchive, readZipArchive } = require('./zipArchive.cjs');
const { EXCLUDED_TABLES } = require('./backupTables.cjs');

const BACKUP_FILE_NAME_REGEX = /^seabattle-backup-\d{4}-\d{2}-\d{2}_\d{2}-\d{2}-\d{2}\.zip$/;

/**
 * @param {string} name
 * @returns {boolean}
 */
function isManagedBackupFileName(name) {
  return typeof name === 'string' && BACKUP_FILE_NAME_REGEX.test(name);
}

/**
 * @param {Date} date
 * @returns {string}
 */
function formatBackupFileName(date) {
  const pad = (n) => String(n).padStart(2, '0');
  return (
    `seabattle-backup-${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}` +
    `_${pad(date.getUTCHours())}-${pad(date.getUTCMinutes())}-${pad(date.getUTCSeconds())}.zip`
  );
}

/**
 * @param {Buffer} buf
 * @returns {string}
 */
function sha256Hex(buf) {
  return crypto.createHash('sha256').update(buf).digest('hex');
}

/**
 * @param {Buffer} buf
 * @returns {string}
 */
function md5Hex(buf) {
  return crypto.createHash('md5').update(buf).digest('hex');
}

/**
 * Serializes DB rows to JSONL (Date values are serialized to ISO strings by JSON.stringify).
 * Empty array -> empty buffer (0 lines).
 * @param {Array<Record<string, unknown>>} rows
 * @returns {Buffer}
 */
function serializeRowsToJsonl(rows) {
  if (!rows.length) return Buffer.from('', 'utf8');
  return Buffer.from(rows.map((row) => JSON.stringify(row)).join('\n') + '\n', 'utf8');
}

/**
 * @param {Buffer} buffer
 * @returns {number}
 */
function countJsonlLines(buffer) {
  const text = buffer.toString('utf8');
  if (text.length === 0) return 0;
  const normalized = text.endsWith('\n') ? text.slice(0, -1) : text;
  if (normalized.length === 0) return 0;
  return normalized.split('\n').length;
}

/**
 * Builds a ZIP bundle containing one *.jsonl per table, manifest.json (with SHA-256 and row counts) and README.txt.
 * @param {Array<{ table: string, rowCount: number, buffer: Buffer }>} tableFiles
 * @param {{ createdAt: Date, commitSha?: string | null, postgresVersion?: string | null }} meta
 * @returns {{ zipBuffer: Buffer, manifest: any, sha256: string, md5: string, sizeBytes: number }}
 */
function buildBackupBundle(tableFiles, meta) {
  const createdAtIso = meta.createdAt.toISOString();
  const manifestTables = tableFiles.map((item) => ({
    table: item.table,
    fileName: `${item.table}.jsonl`,
    rowCount: item.rowCount,
    bytes: item.buffer.length,
    sha256: sha256Hex(item.buffer),
  }));

  const manifest = {
    format: 'seabattle-jsonl-zip',
    version: 1,
    createdAtUtc: createdAtIso,
    commitSha: meta.commitSha || null,
    postgresVersion: meta.postgresVersion || null,
    excludedTables: EXCLUDED_TABLES,
    notes:
      'Каждый файл <table>.jsonl содержит строки таблицы в JSON (одна строка = одна запись, ключи = snake_case колонки БД). ' +
      'Поля дат хранятся в ISO 8601 UTC. Поле board — JSON. Порядок элементов tables — топологический для вставки с учётом FK. ' +
      'Проверяйте sha256 файлов по manifest.json перед восстановлением. Старые бэкапы не восстанавливайте поверх живой БД без runbook.',
    tables: manifestTables,
  };

  const readme =
    `Бэкап Seabattle от ${createdAtIso} UTC\n\n` +
    'Состав: таблицы перечислены в manifest.json (рядом с ним одноимённые .jsonl файлы и этот README.txt).\n' +
    `Всего таблиц: ${manifestTables.length}. Суммарно строк: ${manifestTables.reduce((sum, t) => sum + t.rowCount, 0)}.\n` +
    'Таблицы sessions и email_tokens (токены входа и писем) намеренно не включены — пользователям нужно будет войти заново.\n' +
    'Проверка целостности: sha256 каждого .jsonl указан в manifest.json.\n';

  const entries = [
    { name: 'manifest.json', data: Buffer.from(JSON.stringify(manifest, null, 2), 'utf8') },
    { name: 'README.txt', data: Buffer.from(readme, 'utf8') },
    ...tableFiles.map((item) => ({ name: `${item.table}.jsonl`, data: item.buffer })),
  ];

  const zipBuffer = createZipArchive(entries, meta.createdAt);
  return {
    zipBuffer,
    manifest,
    sha256: sha256Hex(zipBuffer),
    md5: md5Hex(zipBuffer),
    sizeBytes: zipBuffer.length,
  };
}

/**
 * Verifies ZIP CRC32, manifest shape, presence of files and SHA-256 + row counts for every table.
 * @param {Buffer} zipBuffer
 * @returns {{ ok: true, manifest: any, totalRows: number, tableCount: number }}
 */
function verifyBackupBundle(zipBuffer) {
  const entries = readZipArchive(zipBuffer);
  const manifestBuf = entries.get('manifest.json');
  if (!manifestBuf) throw new Error('manifest.json is missing in backup ZIP');
  const manifest = JSON.parse(manifestBuf.toString('utf8'));
  if (manifest.format !== 'seabattle-jsonl-zip' || manifest.version !== 1) {
    throw new Error('Unsupported backup manifest format/version');
  }
  if (!Array.isArray(manifest.tables)) throw new Error('manifest.tables must be an array');

  const expectedNames = new Set(['manifest.json', 'README.txt']);
  let totalRows = 0;
  for (const item of manifest.tables) {
    if (!item || typeof item.table !== 'string' || item.fileName !== `${item.table}.jsonl`) {
      throw new Error('Invalid table entry in manifest');
    }
    expectedNames.add(item.fileName);
    const content = entries.get(item.fileName);
    if (!content) throw new Error('Missing file in ZIP for table ' + item.table);
    if (sha256Hex(content) !== item.sha256) throw new Error('SHA-256 mismatch inside ZIP for ' + item.table);
    if (content.length !== item.bytes) throw new Error('Byte size mismatch inside ZIP for ' + item.table);
    const lines = countJsonlLines(content);
    if (lines !== item.rowCount) {
      throw new Error(`Row count mismatch inside ZIP for ${item.table}: expected ${item.rowCount}, got ${lines}`);
    }
    totalRows += item.rowCount;
  }

  for (const name of entries.keys()) {
    if (!expectedNames.has(name)) throw new Error('Unexpected file in backup ZIP: ' + name);
  }

  return { ok: true, manifest, totalRows, tableCount: manifest.tables.length };
}

module.exports = {
  BACKUP_FILE_NAME_REGEX,
  isManagedBackupFileName,
  formatBackupFileName,
  sha256Hex,
  md5Hex,
  serializeRowsToJsonl,
  countJsonlLines,
  buildBackupBundle,
  verifyBackupBundle,
};
