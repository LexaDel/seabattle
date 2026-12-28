import { ERROR_CODES } from '@seabattle/game-protocol';

import type { PrismaClient } from '../../generated/prisma/client.js';
import type { PresenceModeView } from './model.js';

import { prisma as defaultPrisma } from '../../prisma.js';
import { ApiError } from '../../utils/ApiError.js';
import { isRecordNotFoundError } from '../../utils/isRecordNotFoundError.js';

export async function setPresenceMode(
  userId: string,
  mode: PresenceModeView,
  client: PrismaClient = defaultPrisma,
): Promise<{ mode: PresenceModeView }> {
  try {
    const updated = await client.user.update({
      where: { id: userId },
      data: { presenceMode: mode },
      select: { presenceMode: true },
    });

    return { mode: updated.presenceMode };
  } catch (error) {
    if (isRecordNotFoundError(error)) {
      throw new ApiError('User not found', 404, ERROR_CODES.USER_NOT_FOUND);
    }

    throw error;
  }
}
