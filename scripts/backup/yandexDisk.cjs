// Yandex Disk REST API client (zero npm deps, Node 24 fetch) + safe 5-day retention helpers.
const { isManagedBackupFileName, md5Hex } = require('./backupBundle.cjs');

/**
 * Defense-in-depth check: path must be a direct child file inside folderPath and match our exact backup name regex.
 * @param {string} folderPath
 * @param {{ path?: string, name?: string, type?: string }} item
 */
function assertManagedItemInFolder(folderPath, item) {
  const normalizedFolder = String(folderPath).replace(/\/+$/, '');
  if (!item || item.type !== 'file' || typeof item.name !== 'string' || !isManagedBackupFileName(item.name)) {
    throw new Error('Refusing to delete non-managed backup item');
  }
  if (item.path !== `${normalizedFolder}/${item.name}`) {
    throw new Error('Refusing to delete item outside target backup folder or non-direct child');
  }
}

/**
 * @typedef {{ name: string, path: string, type: string, created?: string, md5?: string }} ManagedItem
 */

/**
 * Pure retention planner: keep newest keepCount managed *.zip files sorted by created desc (tiebreak by name desc).
 * Never includes non-backup files/folders in toDelete.
 * @param {ManagedItem[]} items
 * @param {number} keepCount
 * @returns {{ keep: ManagedItem[], toDelete: ManagedItem[] }}
 */
function planRetention(items, keepCount = 5) {
  if (!Number.isInteger(keepCount) || keepCount < 1) {
    throw new Error('keepCount must be a positive integer');
  }
  const managed = (Array.isArray(items) ? items : []).filter(
    (item) => item && item.type === 'file' && isManagedBackupFileName(item.name),
  );
  const sorted = [...managed].sort((a, b) => {
    const ta = Date.parse(a.created || '');
    const tb = Date.parse(b.created || '');
    if (!Number.isNaN(ta) && !Number.isNaN(tb) && tb !== ta) return tb - ta;
    return String(b.name).localeCompare(String(a.name));
  });
  return {
    keep: sorted.slice(0, keepCount),
    toDelete: sorted.slice(keepCount),
  };
}

/**
 * Creates Yandex Disk API client. Token is sent as `Authorization: OAuth <token>` and never logged.
 * @param {{ token: string, baseUrl?: string, fetchImpl?: typeof fetch, sleepImpl?: (ms: number) => Promise<void> }} options
 */
function createYandexDiskClient(options) {
  const token = options.token;
  if (!token || typeof token !== 'string') throw new Error('YANDEX_DISK_TOKEN is required');
  const baseUrl = (options.baseUrl || 'https://cloud-api.yandex.net').replace(/\/+$/, '');
  const doFetch = options.fetchImpl || globalThis.fetch;
  const sleep = options.sleepImpl || ((ms) => new Promise((resolve) => setTimeout(resolve, ms)));

  function safeText(text) {
    return String(text || '')
      .split(token)
      .join('***')
      .slice(0, 400);
  }

  async function apiRequest(method, queryPath, { allowStatuses = [] } = {}) {
    const url = `${baseUrl}/v1/disk${queryPath}`;
    let lastError = null;
    for (let attempt = 1; attempt <= 3; attempt += 1) {
      let res;
      try {
        res = await doFetch(url, {
          method,
          headers: { Authorization: `OAuth ${token}`, Accept: 'application/json' },
        });
      } catch (err) {
        lastError = err;
        if (attempt < 3) {
          await sleep(1000 * attempt);
          continue;
        }
        throw new Error(`Yandex API network error on ${method} ${queryPath.split('?')[0]}: ${err.message}`);
      }

      if (res.ok || allowStatuses.includes(res.status)) {
        return res;
      }
      if ((res.status === 429 || res.status === 503) && attempt < 3) {
        await sleep(1000 * attempt);
        continue;
      }
      const text = await res.text();
      const err = new Error(`Yandex API ${method} failed (${res.status}): ${safeText(text)}`);
      err.status = res.status;
      throw err;
    }
    throw lastError || new Error('Unexpected Yandex API retry failure');
  }

  async function getResourceMeta(diskPath, { allowNotFound = false } = {}) {
    const q = `?path=${encodeURIComponent(diskPath)}`;
    try {
      const res = await apiRequest('GET', `/resources${q}`);
      return await res.json();
    } catch (err) {
      if (allowNotFound && err && err.status === 404) return null;
      throw err;
    }
  }

  return {
    getResourceMeta,

    async ensureFolder(folderPath) {
      const q = `?path=${encodeURIComponent(folderPath)}`;
      await apiRequest('PUT', `/resources${q}`, { allowStatuses: [409] });
    },

    async listFolderItems(folderPath) {
      const limit = 100;
      let offset = 0;
      const all = [];
      for (let page = 0; page < 100; page += 1) {
        const q = `?path=${encodeURIComponent(folderPath)}&limit=${limit}&offset=${offset}`;
        const res = await apiRequest('GET', `/resources${q}`);
        const body = await res.json();
        const embedded = (body && body._embedded) || {};
        const items = Array.isArray(embedded.items) ? embedded.items : [];
        all.push(...items);
        const total = typeof embedded.total === 'number' ? embedded.total : null;
        if (items.length < limit) break;
        offset += items.length;
        if (total !== null && all.length >= total) break;
      }
      return all;
    },

    async uploadZipArchive(diskPath, zipBuffer) {
      const q = `?path=${encodeURIComponent(diskPath)}&overwrite=true`;
      const linkRes = await apiRequest('GET', `/resources/upload${q}`);
      const link = await linkRes.json();
      if (!link || !link.href) throw new Error('Yandex upload response did not include href');

      let lastStatus = 0;
      for (let attempt = 1; attempt <= 3; attempt += 1) {
        let uploadRes;
        try {
          // OAuth token is NOT needed (and must not be sent) to the upload target URL per Yandex docs.
          uploadRes = await doFetch(link.href, {
            method: link.method || 'PUT',
            body: zipBuffer,
            headers: { 'Content-Type': 'application/octet-stream' },
          });
        } catch {
          if (attempt < 3) {
            await sleep(1000 * attempt);
            continue;
          }
          throw new Error('Yandex binary upload failed due to network error');
        }
        lastStatus = uploadRes.status;
        if (uploadRes.status === 201 || uploadRes.status === 200 || uploadRes.status === 202) break;
        if ((uploadRes.status >= 500 || uploadRes.status === 429) && attempt < 3) {
          await sleep(1000 * attempt);
          continue;
        }
        const text = await uploadRes.text();
        throw new Error(`Yandex binary upload failed (${uploadRes.status}): ${safeText(text)}`);
      }
      if (!(lastStatus === 201 || lastStatus === 200 || lastStatus === 202)) {
        throw new Error('Yandex binary upload failed after retries: status ' + lastStatus);
      }

      // Verify file presence and size (for 202 Accepted poll until it appears in Disk).
      let meta = null;
      for (let i = 0; i < 30; i += 1) {
        meta = await getResourceMeta(diskPath, { allowNotFound: true });
        if (meta && typeof meta.size === 'number' && meta.size === zipBuffer.length) break;
        await sleep(2000);
      }
      if (!meta) throw new Error('Uploaded file did not appear on Yandex Disk');
      if (meta.size !== zipBuffer.length) {
        throw new Error(`Uploaded file size mismatch on Yandex Disk: ${meta.size} vs ${zipBuffer.length}`);
      }
      if (typeof meta.md5 === 'string' && meta.md5.length === 32) {
        const localMd5 = md5Hex(zipBuffer);
        if (meta.md5.toLowerCase() !== localMd5.toLowerCase()) {
          throw new Error('Uploaded file MD5 mismatch on Yandex Disk');
        }
      }
      return meta;
    },

    async downloadFileBuffer(diskPath) {
      const q = `?path=${encodeURIComponent(diskPath)}`;
      const res = await apiRequest('GET', `/resources/download${q}`);
      const link = await res.json();
      if (!link || !link.href) throw new Error('Yandex download response did not include href');

      const dl = await doFetch(link.href, {
        method: 'GET',
        headers: { Authorization: `OAuth ${token}` },
        redirect: 'follow',
      });
      if (!dl.ok) throw new Error(`Yandex file download failed with status ${dl.status}`);
      const arrayBuf = await dl.arrayBuffer();
      return Buffer.from(arrayBuf);
    },

    async deleteManagedFile(folderPath, item) {
      assertManagedItemInFolder(folderPath, item);
      let q = `?path=${encodeURIComponent(item.path)}&permanently=true`;
      if (typeof item.md5 === 'string' && item.md5.length === 32) {
        q += `&md5=${encodeURIComponent(item.md5)}`;
      }
      const res = await apiRequest('DELETE', `/resources${q}`);
      return res.status;
    },
  };
}

/**
 * Runs retention: lists folder and deletes only old managed backup files beyond keepCount (permanently, bypassing Trash).
 * @param {{ client: any, folderPath: string, keepCount?: number }} args
 */
async function performRetention({ client, folderPath, keepCount = 5 }) {
  const items = await client.listFolderItems(folderPath);
  const plan = planRetention(items, keepCount);
  const deletedNames = [];
  for (const item of plan.toDelete) {
    assertManagedItemInFolder(folderPath, item);
    await client.deleteManagedFile(folderPath, item);
    deletedNames.push(item.name);
  }
  return {
    keptNames: plan.keep.map((i) => i.name),
    deletedNames,
  };
}

module.exports = { createYandexDiskClient, planRetention, performRetention, assertManagedItemInFolder };
