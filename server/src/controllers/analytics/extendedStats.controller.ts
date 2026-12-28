import type { Request, Response } from 'express';

import { ERROR_CODES } from '@seabattle/game-protocol';

import { getExtendedStats } from '../../services/analytics/extendedStats/getExtendedStats.js';
import { ApiError } from '../../utils/ApiError.js';
import { assertSupportedPeriod } from '../../utils/assertSupportedPeriod.js';

export async function extendedStatsController(req: Request, res: Response): Promise<void> {
  if (!req.userId) {
    throw new ApiError('Unauthorized', 401, ERROR_CODES.UNAUTHORIZED);
  }

  assertSupportedPeriod(req.query.period);

  const stats = await getExtendedStats(req.userId);

  res.status(200).json({
    success: true,
    data: stats,
  });
}
