import type { AddressInfo } from 'node:net';

import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import { afterEach, describe, expect, it } from 'vitest';

import bundlePkg from '../../scripts/backup/backupBundle.cjs';
import { BACKUP_CONTAINER_START_COMMAND, runBackupJob } from '../../scripts/backup/backupRunner.mjs';
import tablesPkg from '../../scripts/backup/backupTables.cjs';
import corePkg from '../../scripts/backup/executeBackupCore.cjs';
import { getMoscowDayStartUtcMs, hasManagedBackupSince } from '../../scripts/backup/scheduleGuard.mjs';
import yandexPkg from '../../scripts/backup/yandexDisk.cjs';
import zipPkg from '../../scripts/backup/zipArchive.cjs';

const { createZipArchive, readZipArchive, crc32 } = zipPkg;
const { BACKUP_TABLES, EXCLUDED_TABLES, buildSelectSql } = tablesPkg;
const {
  buildBackupBundle,
  verifyBackupBundle,
  formatBackupFileName,
  BACKUP_FILE_NAME_REGEX,
  serializeRowsToJsonl,
  isManagedBackupFileName,
} = bundlePkg;
const { createYandexDiskClient, planRetention, assertManagedItemInFolder } = yandexPkg;
const { runContainerBackupCore } = corePkg;

const instantSleep = async () => {};

function makeSampleTableFiles() {
  return [
    {
      table: 'users',
      rowCount: 2,
      buffer: serializeRowsToJsonl([
        { id: 'u1', display_name: 'Иван', created_at: new Date('2026-12-21T08:00:00.000Z') },
        { id: 'u2', display_name: 'Bob', created_at: new Date('2026-12-21T09:00:00.000Z') },
      ]),
    },
    {
      table: 'match_board_snapshots',
      rowCount: 1,
      buffer: serializeRowsToJsonl([{ id: 's1', board: { version: 1, cells: [{ x: 0, y: 1, state: 'sunk' }] } }]),
    },
    { table: 'friendships', rowCount: 0, buffer: serializeRowsToJsonl([]) },
  ];
}

interface FakeYandexItem {
  name: string;
  path: string;
  type: 'file' | 'dir';
  size: number;
  md5: string;
  created: string;
  buffer: Buffer;
}

async function startFakeYandexServer(options: { corruptUpload?: boolean; failUpload?: boolean; token: string }) {
  const files = new Map<string, FakeYandexItem>();
  const folders = new Set<string>(['disk:/seabattle-backups']);
  const requests: Array<{ method: string; url: string; auth?: string; md5?: string; permanently?: string }> = [];
  let clock = Date.parse('2026-12-28T00:00:00.000Z');
  const nextCreated = () => new Date((clock += 1000)).toISOString();

  const server = http.createServer((req, res) => {
    const origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    const u = new URL(req.url || '/', origin);
    const p = u.pathname;
    const auth = req.headers.authorization as string | undefined;

    const json = (status: number, body: unknown) => {
      res.writeHead(status, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(body));
    };

    const readBody = async () => {
      const parts: Buffer[] = [];
      for await (const chunk of req) parts.push(Buffer.from(chunk));
      return Buffer.concat(parts);
    };

    (async () => {
      if (p.startsWith('/fake-uploader/')) {
        requests.push({ method: req.method || 'PUT', url: p, auth });
        const body = await readBody();
        if (options.failUpload) {
          json(500, { message: 'simulated upload failure' });
          return;
        }
        const folder = u.searchParams.get('folder') || 'disk:/seabattle-backups';
        const name = decodeURIComponent(p.slice('/fake-uploader/'.length));
        const stored = options.corruptUpload ? Buffer.concat([body, Buffer.from('corrupt')]) : body;
        const key = `${folder}/${name}`;
        folders.add(folder);
        files.set(key, {
          name,
          path: key,
          type: 'file',
          size: stored.length,
          md5: crypto.createHash('md5').update(stored).digest('hex'),
          created: nextCreated(),
          buffer: stored,
        });
        res.writeHead(201);
        res.end();
        return;
      }

      if (p.startsWith('/fake-download/')) {
        requests.push({ method: req.method || 'GET', url: p, auth });
        if (auth !== `OAuth ${options.token}`) {
          json(401, { message: `bad download auth: ${auth}` });
          return;
        }
        const key = decodeURIComponent(p.slice('/fake-download/'.length));
        const item = files.get(key);
        if (!item) {
          json(404, { message: 'not found' });
          return;
        }
        res.writeHead(200, { 'Content-Type': 'application/zip' });
        res.end(item.buffer);
        return;
      }

      // cloud-api endpoints require OAuth token
      if (auth !== `OAuth ${options.token}`) {
        // Include token in error text to prove client redacts it
        json(401, { message: `unauthorized token=${auth}` });
        return;
      }

      if (p === '/v1/disk/resources' && req.method === 'PUT') {
        const folder = u.searchParams.get('path') || '';
        requests.push({ method: 'PUT', url: u.toString() });
        if (folders.has(folder)) {
          json(409, { error: 'DiskResourceAlreadyExistsError', message: 'exists' });
          return;
        }
        folders.add(folder);
        json(201, { href: 'http://localhost/' });
        return;
      }

      if (p === '/v1/disk/resources/upload' && req.method === 'GET') {
        const folder = u.searchParams.get('path') || '';
        const fileName = folder.split('/').pop() || 'x';
        const parent = folder.slice(0, folder.length - fileName.length - 1);
        requests.push({ method: 'GET', url: u.toString() });
        json(200, {
          href: `${origin}/fake-uploader/${encodeURIComponent(fileName)}?folder=${encodeURIComponent(parent)}`,
          method: 'PUT',
          templated: false,
        });
        return;
      }

      if (p === '/v1/disk/resources/download' && req.method === 'GET') {
        const key = u.searchParams.get('path') || '';
        requests.push({ method: 'GET', url: u.toString() });
        if (!files.has(key)) {
          json(404, { message: 'no file' });
          return;
        }
        json(200, { href: `${origin}/fake-download/${encodeURIComponent(key)}`, method: 'GET' });
        return;
      }

      if (p === '/v1/disk/resources' && req.method === 'DELETE') {
        const key = u.searchParams.get('path') || '';
        const md5 = u.searchParams.get('md5') || undefined;
        const permanently = u.searchParams.get('permanently') || undefined;
        requests.push({ method: 'DELETE', url: u.toString(), md5, permanently });
        const item = files.get(key);
        if (!item) {
          json(404, { message: 'not found' });
          return;
        }
        if (md5 && md5 !== item.md5) {
          json(400, { message: 'md5 mismatch on delete' });
          return;
        }
        files.delete(key);
        res.writeHead(204);
        res.end();
        return;
      }

      if (p === '/v1/disk/resources' && req.method === 'GET') {
        const key = u.searchParams.get('path') || '';
        requests.push({ method: 'GET', url: u.toString() });
        if (files.has(key)) {
          json(200, files.get(key));
          return;
        }
        if (folders.has(key)) {
          const limit = Number(u.searchParams.get('limit') || '20');
          const offset = Number(u.searchParams.get('offset') || '0');
          const allChildren = [...files.values()].filter(
            (f) => f.path.startsWith(key + '/') && !f.path.slice(key.length + 1).includes('/'),
          );
          const slice = allChildren.slice(offset, offset + limit);
          json(200, {
            path: key,
            type: 'dir',
            _embedded: { total: allChildren.length, limit, offset, items: slice },
          });
          return;
        }
        json(404, { message: 'not found' });
        return;
      }

      json(404, { message: 'unhandled fake route ' + p });
    })().catch((e) => json(500, { message: String(e) }));
  });

  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

  return {
    origin,
    files,
    requests,
    async close() {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    },
  };
}

const openServers: Array<{ close: () => Promise<void> }> = [];
afterEach(async () => {
  while (openServers.length) {
    const s = openServers.pop();
    if (s) await s.close();
  }
});

function parsePrismaModels(schemaText: string) {
  const lines = schemaText.split(/\r?\n/);
  const modelNames = new Set<string>();
  const rawModels: Array<{ name: string; lines: string[] }> = [];
  let current: { name: string; lines: string[] } | null = null;

  for (const line of lines) {
    const t = line.trim();
    const start = t.match(/^model\s+(\w+)\s*\{/);
    if (start) {
      current = { name: start[1], lines: [] };
      rawModels.push(current);
      modelNames.add(start[1]);
      continue;
    }
    if (current && t === '}') {
      current = null;
      continue;
    }
    if (current) current.lines.push(t);
  }

  const result = new Map<string, { modelName: string; pk: string; columns: string[] }>();
  for (const m of rawModels) {
    let table = m.name;
    const pkLine = m.lines.find((l) => l.includes(' @id '));
    for (const l of m.lines) {
      const mapMatch = l.match(/@@map\("([^"]+)"\)/);
      if (mapMatch) table = mapMatch[1];
    }
    const columns: string[] = [];
    let pk = '';
    for (const l of m.lines) {
      if (!l || l.startsWith('//') || l.startsWith('@@')) continue;
      const fm = l.match(/^(\w+)\s+([A-Za-z]+)(\[\])?(\?)?(.*)$/);
      if (!fm) continue;
      const [, fieldName, baseType, isArr, , rest] = fm;
      if (isArr || modelNames.has(baseType)) continue; // relation field
      const mapCol = rest.match(/@map\("([^"]+)"\)/);
      const col = mapCol ? mapCol[1] : fieldName;
      columns.push(col);
      if (rest.includes('@id')) pk = col;
    }
    expect(pkLine, `model ${m.name} must have @id`).toBeTruthy();
    result.set(table, { modelName: m.name, pk, columns: columns.toSorted() });
  }
  return result;
}

const mk = (name: string, created: string, type: 'file' | 'dir' = 'file') => ({
  name,
  path: `disk:/seabattle-backups/${name}`,
  type,
  created,
  md5: 'a'.repeat(32),
});

async function seedOldBackups(origin: string, count: number) {
  // Use raw fetch to seed old files directly via uploader simulation
  for (let i = 1; i <= count; i += 1) {
    const name = `seabattle-backup-2026-12-${String(i).padStart(2, '0')}_01-00-00.zip`;
    await fetch(`${origin}/fake-uploader/${name}`, { method: 'PUT', body: Buffer.from(`old-${i}`) });
  }
  await fetch(`${origin}/fake-uploader/${encodeURIComponent('important-notes.txt')}`, {
    method: 'PUT',
    body: Buffer.from('user file must never be deleted'),
  });
}

function makeMockRailway(initialStartCommand: string, simulateFailure = false) {
  const vars = new Map<string, string>();
  let deployV2Calls = 0;
  let updateCalls = 0;
  let deployments = [{ id: 'dep-initial', status: 'SUCCESS', createdAt: '2026-12-28T00:00:00.000Z' }];
  let logQueue: string[] = [];
  const seenLogs = new Set<string>();

  return {
    vars,
    get deployV2Calls() {
      return deployV2Calls;
    },
    get updateCalls() {
      return updateCalls;
    },
    async listProjectServices() {
      return [{ id: 'svc-job', name: 'db-backup-job', deletedAt: null }];
    },
    async getServiceDatabaseUrl() {
      return 'postgresql://user:pw@postgres.railway.internal:5432/railway';
    },
    async upsertVariables({ variables }: { variables: Record<string, string> }) {
      for (const [k, v] of Object.entries(variables)) vars.set(k, v);
    },
    async hasVariable({ name }: { name: string }) {
      return vars.has(name);
    },
    async deleteVariable({ name }: { name: string }) {
      vars.delete(name);
    },
    async getInstance() {
      return {
        startCommand: initialStartCommand,
        healthcheckPath: null,
        restartPolicyType: 'NEVER',
        dockerfilePath: 'server/Dockerfile',
        numReplicas: 1,
      };
    },
    async updateInstance() {
      updateCalls += 1;
      const id = `dep-auto-${updateCalls}`;
      deployments = [{ id, status: 'BUILDING', createdAt: new Date().toISOString() }, ...deployments];
      logQueue = [
        `SEABACKUP_RESULT ${JSON.stringify({ ok: true, sha256: 'a'.repeat(64), keptNames: ['k1'], deletedNames: [], fileName: 'f.zip' })}`,
        'SEABACKUP_DONE_RC=0',
      ];
    },
    async deployCommit() {
      deployV2Calls += 1;
      logQueue = simulateFailure
        ? ['SEABACKUP_ERROR {"ok":false,"message":"simulated backup error"}', 'SEABACKUP_DONE_RC=1']
        : [
            `SEABACKUP_RESULT ${JSON.stringify({ ok: true, sha256: 'b'.repeat(64), keptNames: ['k1'], deletedNames: [], fileName: 'f.zip' })}`,
            'SEABACKUP_DONE_RC=0',
          ];
      return 'dep-explicit-1';
    },
    async listDeployments() {
      return deployments;
    },
    async stopDeployment() {},
    async getDeploymentStatus() {
      return 'DEPLOYING';
    },
    async getLogMessages() {
      const out = [...logQueue, ...seenLogs];
      for (const l of logQueue) seenLogs.add(l);
      logQueue = [];
      return out;
    },
    sleep: instantSleep,
  };
}

describe('backup scripts: ZIP writer/reader', () => {
  it('creates valid deflate ZIP with CRC32 and reads entries back exactly (incl. unicode and empty file)', () => {
    const entries = [
      { name: 'manifest.json', data: '{"hello":"world"}' },
      { name: 'users.jsonl', data: '{"name":"Иван"}\n' },
      { name: 'empty.jsonl', data: '' },
    ];
    const zip = createZipArchive(entries, new Date('2026-12-28T01:00:00.000Z'));
    expect(crc32(Buffer.from('123456789'))).toBe(0xcbf43926);

    const read = readZipArchive(zip);
    expect(read.size).toBe(3);
    expect(read.get('manifest.json')?.toString('utf8')).toBe('{"hello":"world"}');
    expect(read.get('users.jsonl')?.toString('utf8')).toBe('{"name":"Иван"}\n');
    expect(read.get('empty.jsonl')?.length).toBe(0);
  });

  it('detects corrupted archive bytes (CRC32 or inflate error)', () => {
    const zip = createZipArchive([{ name: 'a.jsonl', data: 'hello world hello world\n'.repeat(20) }]);
    const copy = Buffer.from(zip);
    copy[40] = copy[40] ^ 0xff;
    expect(() => readZipArchive(copy)).toThrow();
  });
});

describe('backup scripts: schema synchronization guard (Prisma schema <-> BACKUP_TABLES)', () => {
  it('exports exactly all 12 business tables with exact columns and PKs; only sessions and email_tokens are excluded', () => {
    const schema = fs.readFileSync('server/prisma/schema.prisma', 'utf8');
    const expected = parsePrismaModels(schema);
    expect(expected.size).toBe(14); // 12 backed up + sessions + email_tokens

    const backedNames = BACKUP_TABLES.map((s: { table: string }) => s.table).toSorted();
    const nonExcluded = [...expected.keys()].filter((t) => !EXCLUDED_TABLES.includes(t)).toSorted();
    expect(backedNames).toEqual(nonExcluded);

    for (const spec of BACKUP_TABLES as Array<{ modelName: string; table: string; pk: string; columns: string[] }>) {
      const exp = expected.get(spec.table);
      expect(exp, `table ${spec.table} exists in schema`).toBeTruthy();
      expect(spec.modelName).toBe(exp!.modelName);
      expect(spec.pk).toBe(exp!.pk);
      expect([...spec.columns].toSorted()).toEqual(exp!.columns);
      expect(spec.columns).toContain(spec.pk);

      const sqlFirst = buildSelectSql(spec, false);
      const sqlNext = buildSelectSql(spec, true);
      expect(sqlFirst).toContain(`FROM "${spec.table}"`);
      expect(sqlFirst).not.toContain('WHERE');
      expect(sqlFirst).toContain(`ORDER BY "${spec.pk}" ASC LIMIT $1`);
      expect(sqlNext).toContain(`WHERE "${spec.pk}" > $1`);
      expect(sqlNext).toContain(`LIMIT $2`);
    }

    expect([...EXCLUDED_TABLES].toSorted()).toEqual(['email_tokens', 'sessions']);
  });
});

describe('backup scripts: bundle build, verification and filenames', () => {
  it('builds a self-verifying bundle with SHA-256 per table and serializes Date to ISO strings', () => {
    const files = makeSampleTableFiles();
    const b = buildBackupBundle(files, { createdAt: new Date('2026-12-28T01:00:00.000Z'), commitSha: 'abc123' });
    const v = verifyBackupBundle(b.zipBuffer);
    expect(v.ok).toBe(true);
    expect(v.totalRows).toBe(3);
    expect(b.md5).toHaveLength(32);
    expect(b.sha256).toHaveLength(64);

    const entries = readZipArchive(b.zipBuffer);
    const usersText = entries.get('users.jsonl')!.toString('utf8');
    expect(usersText).toContain('2026-12-21T08:00:00.000Z');
    expect(usersText).toContain('Иван');
    expect(entries.get('friendships.jsonl')!.length).toBe(0);

    // Tamper: rebuild zip with different table content but same manifest -> must fail SHA check
    const badManifest = Buffer.from(JSON.stringify(b.manifest));
    const tampered = createZipArchive([
      { name: 'manifest.json', data: badManifest },
      { name: 'README.txt', data: entries.get('README.txt')! },
      { name: 'users.jsonl', data: 'tampered\n' },
      ...files.slice(1).map((f) => ({ name: `${f.table}.jsonl`, data: f.buffer })),
    ]);
    expect(() => verifyBackupBundle(tampered)).toThrow();
  });

  it('formats strict backup file names matching BACKUP_FILE_NAME_REGEX', () => {
    const name = formatBackupFileName(new Date('2026-12-28T01:00:05.000Z'));
    expect(name).toBe('seabattle-backup-2026-12-28_01-00-05.zip');
    expect(BACKUP_FILE_NAME_REGEX.test(name)).toBe(true);
    expect(isManagedBackupFileName('seabattle-backup-2026-12-28.zip')).toBe(false);
  });
});

describe('backup scripts: retention planner and folder guards', () => {
  it('keeps exactly newest 5 managed backups and never marks other files or folders for deletion', () => {
    const items = [
      mk('seabattle-backup-2026-12-20_01-00-00.zip', '2026-12-20T01:00:00Z'),
      mk('notes.txt', '2026-12-28T05:00:00Z'),
      mk('photo.png', '2026-12-27T05:00:00Z'),
      mk('seabattle-backup-2026-12-21_01-00-00.zip', '2026-12-21T01:00:00Z'),
      mk('seabattle-backup-2026-12-22_01-00-00.zip', '2026-12-22T01:00:00Z', 'dir'), // folder named like backup -> skip
      mk('seabattle-backup-2026-12-23_01-00-00.zip', '2026-12-23T01:00:00Z'),
      mk('seabattle-backup-2026-12-24_01-00-00.zip', '2026-12-24T01:00:00Z'),
      mk('seabattle-backup-2026-12-25_01-00-00.zip', '2026-12-25T01:00:00Z'),
      mk('seabattle-backup-2026-12-26_01-00-00.zip', '2026-12-26T01:00:00Z'),
      mk('seabattle-backup-2026-12-18.txt', '2026-12-18T01:00:00Z'),
    ];
    const p = planRetention(items, 5);
    expect(p.keep.map((i) => i.name)).toEqual([
      'seabattle-backup-2026-12-26_01-00-00.zip',
      'seabattle-backup-2026-12-25_01-00-00.zip',
      'seabattle-backup-2026-12-24_01-00-00.zip',
      'seabattle-backup-2026-12-23_01-00-00.zip',
      'seabattle-backup-2026-12-21_01-00-00.zip',
    ]);
    expect(p.toDelete.map((i) => i.name)).toEqual(['seabattle-backup-2026-12-20_01-00-00.zip']);
    expect(planRetention(items, 20).toDelete).toEqual([]);
    expect(() => planRetention(items, 0)).toThrow();
  });

  it('refuses paths outside folder or non-matching names', () => {
    expect(() =>
      assertManagedItemInFolder('disk:/seabattle-backups', {
        type: 'file',
        name: 'seabattle-backup-2026-12-25_01-00-00.zip',
        path: 'disk:/other/seabattle-backup-2026-12-25_01-00-00.zip',
      }),
    ).toThrow();
    expect(() =>
      assertManagedItemInFolder('disk:/seabattle-backups', {
        type: 'file',
        name: '../secret.zip',
        path: 'disk:/seabattle-backups/../secret.zip',
      }),
    ).toThrow();
    expect(() =>
      assertManagedItemInFolder('disk:/seabattle-backups', {
        type: 'file',
        name: 'important-notes.zip',
        path: 'disk:/seabattle-backups/important-notes.zip',
      }),
    ).toThrow();
  });
});

describe('backup scripts: end-to-end core over real local HTTP fake Yandex API', () => {
  it('uploads verified zip, round-trips SHA-256 and permanently deletes only old managed archives beyond 5 (preserves non-backup files, paginates >100 items)', async () => {
    const token = 'test-oauth-token-abcdef123456';
    const fake = await startFakeYandexServer({ token });
    openServers.push(fake);
    await seedOldBackups(fake.origin, 7);
    // Add 105 non-backup files to force listFolderItems pagination (>100 items)
    for (let i = 0; i < 105; i += 1) {
      await fetch(`${fake.origin}/fake-uploader/${encodeURIComponent(`misc-${i}.log`)}`, {
        method: 'PUT',
        body: Buffer.from('x'),
      });
    }

    const files = makeSampleTableFiles();
    const result = await runContainerBackupCore({
      exportTables: async () => ({ tableFiles: files, postgresVersion: 'PostgreSQL fake' }),
      yandexClient: createYandexDiskClient({
        token,
        baseUrl: fake.origin,
        sleepImpl: instantSleep,
      }),
      config: {
        folderPath: 'disk:/seabattle-backups',
        keepCount: 5,
      },
      now: () => new Date('2026-12-28T01:00:00.000Z'),
    });

    expect(result.ok).toBe(true);
    expect(result.deletedNames).toHaveLength(3);
    expect(result.keptNames).toHaveLength(5);
    expect(result.deletedNames).toEqual([
      'seabattle-backup-2026-12-03_01-00-00.zip',
      'seabattle-backup-2026-12-02_01-00-00.zip',
      'seabattle-backup-2026-12-01_01-00-00.zip',
    ]);

    // Fake server sees every DELETE with permanently=true and matching md5, and never deletes important-notes.txt
    const deletes = fake.requests.filter((r) => r.method === 'DELETE');
    expect(deletes).toHaveLength(3);
    for (const d of deletes) {
      expect(d.permanently).toBe('true');
      expect(d.md5).toBeTruthy();
    }
    expect(fake.files.has('disk:/seabattle-backups/important-notes.txt')).toBe(true);

    // No OAuth token leaked to binary uploader URLs
    const uploadPuts = fake.requests.filter((r) => r.url.startsWith('/fake-uploader/'));
    for (const u of uploadPuts) expect(u.auth).toBeUndefined();

    // Remaining managed backup files are exactly 5
    const remainingManaged = [...fake.files.values()].filter((f) => isManagedBackupFileName(f.name));
    expect(remainingManaged).toHaveLength(5);
  });

  it('does NOT delete any old backups when upload round-trip bytes are corrupted', async () => {
    const token = 'test-oauth-token-corrupt';
    const fake = await startFakeYandexServer({ token, corruptUpload: true });
    openServers.push(fake);
    await seedOldBackups(fake.origin, 7);

    await expect(
      runContainerBackupCore({
        exportTables: async () => ({ tableFiles: makeSampleTableFiles(), postgresVersion: null }),
        yandexClient: createYandexDiskClient({ token, baseUrl: fake.origin, sleepImpl: instantSleep }),
        config: { folderPath: 'disk:/seabattle-backups', keepCount: 5 },
        now: () => new Date('2026-12-28T02:00:00Z'),
      }),
    ).rejects.toThrow();

    expect(fake.requests.filter((r) => r.method === 'DELETE')).toHaveLength(0);
    for (let i = 1; i <= 7; i += 1) {
      const name = `seabattle-backup-2026-12-${String(i).padStart(2, '0')}_01-00-00.zip`;
      expect(fake.files.has(`disk:/seabattle-backups/${name}`)).toBe(true);
    }
  });

  it('fails with sanitized message when OAuth token is wrong and never leaks token into error text', async () => {
    const realToken = 'correct-secret-token-999';
    const fake = await startFakeYandexServer({ token: realToken });
    openServers.push(fake);
    const badToken = 'wrong-secret-token-LEAK-CHECK-777';
    const client = createYandexDiskClient({ token: badToken, baseUrl: fake.origin, sleepImpl: instantSleep });

    try {
      await client.listFolderItems('disk:/seabattle-backups');
      throw new Error('expected rejection');
    } catch (e) {
      const err = e as Error;
      expect(err.message).toContain('401');
      expect(err.message).not.toContain(badToken);
      expect(err.message).toContain('***');
    }
  });
});

describe('backup scripts: GitHub Actions runner orchestration (backupRunner.mjs)', () => {
  it('unchanged instance: deploys exactly once via deployV2, injects token only during run and removes it afterwards', async () => {
    const expectedStart = BACKUP_CONTAINER_START_COMMAND;
    const mock = makeMockRailway(expectedStart);
    const logs: string[] = [];
    const secret = 'YANDEX_SECRET_TOKEN_SHOULD_NOT_LEAK';

    const out = await runBackupJob({
      railway: mock,
      dryRun: false,
      yandexToken: secret,
      config: {
        projectId: 'p',
        environmentId: 'e',
        serverServiceId: 'srv',
        serviceName: 'db-backup-job',
        repo: 'r',
        commitSha: 'c'.repeat(40),
        folderPath: 'disk:/seabattle-backups',
        keepCount: 5,
      },
      logger: (m: string) => {
        logs.push(m);
      },
      sleepImpl: instantSleep,
    });

    expect(out.result.ok).toBe(true);
    expect(mock.deployV2Calls).toBe(1);
    expect(mock.updateCalls).toBe(0);
    expect(mock.vars.has('YANDEX_DISK_TOKEN')).toBe(false);
    expect(mock.vars.has('BACKUP_DRY_RUN')).toBe(false);
    for (const l of logs) expect(l).not.toContain(secret);
  });

  it('outdated instance startCommand: uses auto-deployment created by serviceInstanceUpdate and never calls deployV2', async () => {
    const mock = makeMockRailway('old-start-command');
    const out = await runBackupJob({
      railway: mock,
      dryRun: true,
      config: {
        projectId: 'p',
        environmentId: 'e',
        serverServiceId: 'srv',
        serviceName: 'db-backup-job',
        repo: 'r',
        commitSha: 'c'.repeat(40),
        folderPath: 'disk:/seabattle-backups',
        keepCount: 5,
      },
      sleepImpl: instantSleep,
    });
    expect(out.deploymentId).toBe('dep-auto-1');
    expect(mock.updateCalls).toBe(1);
    expect(mock.deployV2Calls).toBe(0);
  });

  it('failed container run: rejects with error and still cleans temporary token variables in finally', async () => {
    const mock = makeMockRailway(BACKUP_CONTAINER_START_COMMAND, true);
    await expect(
      runBackupJob({
        railway: mock,
        dryRun: false,
        yandexToken: 'temp-token-to-clean',
        config: {
          projectId: 'p',
          environmentId: 'e',
          serverServiceId: 'srv',
          serviceName: 'db-backup-job',
          repo: 'r',
          commitSha: 'c'.repeat(40),
          folderPath: 'disk:/seabattle-backups',
          keepCount: 5,
        },
        sleepImpl: instantSleep,
      }),
    ).rejects.toThrow(/simulated backup error/);

    expect(mock.vars.has('YANDEX_DISK_TOKEN')).toBe(false);
    expect(mock.vars.has('BACKUP_DRY_RUN')).toBe(false);
  });
});

describe('backup scripts: schedule guard (Moscow calendar day catch-up)', () => {
  it('computes 00:00 MSK day start in UTC (UTC+3) across midnight boundary', () => {
    // 2026-12-29T20:59:59Z = 23:59:59 MSK Dec 29 -> start of Dec 29 MSK is 2026-12-28T21:00:00Z
    expect(new Date(getMoscowDayStartUtcMs(new Date('2026-12-29T20:59:59Z'))).toISOString()).toBe(
      '2026-12-28T21:00:00.000Z',
    );
    // 2026-12-29T21:00:00Z = 00:00:00 MSK Dec 30 -> start of Dec 30 MSK is 2026-12-29T21:00:00Z
    expect(new Date(getMoscowDayStartUtcMs(new Date('2026-12-29T21:00:00Z'))).toISOString()).toBe(
      '2026-12-29T21:00:00.000Z',
    );
  });

  it('detects whether today MSK archive exists (yesterday late-evening archive does NOT suppress morning run)', () => {
    const isManaged = (n: string) => isManagedBackupFileName(n);
    const dayStartDec30Msk = getMoscowDayStartUtcMs(new Date('2026-12-30T01:17:00.000Z')); // 04:17 MSK Dec 30

    const yesterdayLateMsk = [
      {
        name: 'seabattle-backup-2026-12-29_20-30-00.zip',
        type: 'file',
        path: 'p',
        created: '2026-12-29T20:30:00.000Z',
      }, // 23:30 MSK Dec 29
      { name: 'notes.txt', type: 'file', path: 'p2', created: '2026-12-30T00:00:00.000Z' }, // non-backup newer file ignored
    ];
    // Yesterday 23:30 MSK < today 00:00 MSK -> morning run on Dec 30 must NOT be skipped!
    expect(hasManagedBackupSince(yesterdayLateMsk, dayStartDec30Msk, isManaged)).toBe(false);

    const todayEarlyMsk = [
      ...yesterdayLateMsk,
      {
        name: 'seabattle-backup-2026-12-30_01-17-05.zip',
        type: 'file',
        path: 'p3',
        created: '2026-12-30T01:17:05.000Z',
      }, // 04:17:05 MSK Dec 30
    ];
    // Created today at 04:17 MSK -> insurance runs at 08:23 and 16:41 must be skipped!
    expect(hasManagedBackupSince(todayEarlyMsk, dayStartDec30Msk, isManaged)).toBe(true);

    // Insurance scenario: morning runs dropped, only insurance at 16:41 made backup -> tomorrow 04:17 still runs!
    const tomorrowDayStartMsk = getMoscowDayStartUtcMs(new Date('2026-12-31T01:17:00.000Z')); // 04:17 MSK Dec 31
    expect(hasManagedBackupSince(todayEarlyMsk, tomorrowDayStartMsk, isManaged)).toBe(false);
  });
});
