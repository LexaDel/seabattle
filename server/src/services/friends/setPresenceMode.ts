import { ERROR_CODES } from '@seabattle/game-protocol';

import type { PrismaClient } from '../../generated/prisma/client.js';
import type { PresenceModeView } from './model.js';

import { prisma as defaultPrisma } from '../../prisma.js';
import { ApiError } from '../../utils/ApiError.js';
import { isRecordNotFoundError } from '../../utils/isRecordNotFoundError.js';

export type PresenceModeChangeHandler = (userId: string, mode: PresenceModeView) => Promise<void> | void;

export async function setPresenceMode(
  userId: string,
  mode: PresenceModeView,
  client: PrismaClient = defaultPrisma,
  onModeChanged?: PresenceModeChangeHandler,
): Promise<{ mode: PresenceModeView }> {
  let updated: { presenceMode: PresenceModeView };

  try {
    updated = await client.user.update({
      where: { id: userId },
      data: { presenceMode: mode },
      select: { presenceMode: true },
    });
  } catch (error) {
    if (isRecordNotFoundError(error)) {
      throw new ApiError('User not found', 404, ERROR_CODES.USER_NOT_FOUND);
    }

    throw error;
  }

  if (onModeChanged) {
    await onModeChanged(userId, updated.presenceMode);
  }

  return { mode: updated.presenceMode };
}
