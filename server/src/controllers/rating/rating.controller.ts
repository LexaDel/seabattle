import type { Request, Response } from 'express';

import { ERROR_CODES } from '@seabattle/game-protocol';

import { getRatingLeaderboard } from '../../services/rating/getRatingLeaderboard.js';
import { ApiError } from '../../utils/ApiError.js';
import { assertSupportedPeriod } from '../../utils/assertSupportedPeriod.js';
import { formatZodIssues } from '../../utils/validation.js';
import { paginationQuerySchema } from '../../validation/analytics.schema.js';

export async function getRatingController(req: Request, res: Response): Promise<void> {
  if (!req.userId) {
    throw new ApiError('Unauthorized', 401, ERROR_CODES.UNAUTHORIZED);
  }

  assertSupportedPeriod(req.query.period);

  const parsed = paginationQuerySchema.safeParse({
    page: req.query.page,
    limit: req.query.limit,
  });

  if (!parsed.success) {
    throw new ApiError(formatZodIssues(parsed.error), 400, ERROR_CODES.VALIDATION_ERROR);
  }

  const result = await getRatingLeaderboard(req.userId, parsed.data.page, parsed.data.limit);

  res.status(200).json({
    success: true,
    data: result,
  });
}
