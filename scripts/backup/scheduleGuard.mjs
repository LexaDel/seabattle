// Pure helpers for schedule catch-up guard (Europe/Moscow fixed UTC+3, no DST since 2014).

/**
 * Returns UTC timestamp in ms of 00:00:00.000 Europe/Moscow (UTC+3) of the given moment.
 * @param {Date} now
 * @returns {number}
 */
export function getMoscowDayStartUtcMs(now) {
  const MSK_OFFSET_MS = 3 * 60 * 60 * 1000;
  const mskShifted = new Date(now.getTime() + MSK_OFFSET_MS);
  return Date.UTC(mskShifted.getUTCFullYear(), mskShifted.getUTCMonth(), mskShifted.getUTCDate()) - MSK_OFFSET_MS;
}

/**
 * Returns true if among folder items there is already a managed backup archive created on or after `sinceUtcMs`.
 * Pure function — easy to unit test at day boundaries.
 * @param {Array<{ name?: string, path?: string, type?: string, created?: string }>} items
 * @param {number} sinceUtcMs
 * @param {(name: string) => boolean} isManagedName
 * @returns {boolean}
 */
export function hasManagedBackupSince(items, sinceUtcMs, isManagedName) {
  for (const item of items || []) {
    if (!item || item.type !== 'file' || !isManagedName(item.name || '')) continue;
    const t = Date.parse(item.created || '');
    if (!Number.isNaN(t) && t >= sinceUtcMs) return true;
  }
  return false;
}
