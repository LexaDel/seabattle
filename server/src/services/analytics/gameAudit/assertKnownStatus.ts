import type { LegacyGameStatus } from './model.js';

import { LEGACY_GAME_STATUSES } from './constants.js';

export function assertKnownStatus(status: string): status is LegacyGameStatus {
  return LEGACY_GAME_STATUSES.includes(status as LegacyGameStatus);
}
