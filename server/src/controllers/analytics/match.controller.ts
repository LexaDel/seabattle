import type { Request, Response } from 'express';

import { ERROR_CODES } from '@seabattle/game-protocol';

import { getMatchDetail, getMatchHistory, reportAiMatch } from '../../services/analytics/history/index.js';
import { ApiError } from '../../utils/ApiError.js';
import { formatZodIssues } from '../../utils/validation.js';
import {
  aiMatchCompletionSchema,
  matchIdParamSchema,
  matchListQuerySchema,
} from '../../validation/analytics.schema.js';

export async function listMatchesController(req: Request, res: Response): Promise<void> {
  if (!req.userId) {
    throw new ApiError('Unauthorized', 401, ERROR_CODES.UNAUTHORIZED);
  }

  const parsed = matchListQuerySchema.safeParse({
    page: req.query.page,
    limit: req.query.limit,
    result: req.query.result,
    opponent: req.query.opponent,
    mode: req.query.mode,
    from: req.query.from,
    to: req.query.to,
  });

  if (!parsed.success) {
    throw new ApiError(formatZodIssues(parsed.error), 400, ERROR_CODES.VALIDATION_ERROR);
  }

  const result = await getMatchHistory(req.userId, parsed.data);

  res.status(200).json({
    success: true,
    data: result,
  });
}

export async function reportAiMatchController(req: Request, res: Response): Promise<void> {
  if (!req.userId) {
    throw new ApiError('Unauthorized', 401, ERROR_CODES.UNAUTHORIZED);
  }

  const parsed = aiMatchCompletionSchema.safeParse(req.body);

  if (!parsed.success) {
    throw new ApiError(formatZodIssues(parsed.error), 400, ERROR_CODES.VALIDATION_ERROR);
  }

  const result = await reportAiMatch(req.userId, parsed.data);

  res.status(result.created ? 201 : 200).json({
    success: true,
    data: { id: result.id },
  });
}

export async function getMatchDetailController(req: Request, res: Response): Promise<void> {
  if (!req.userId) {
    throw new ApiError('Unauthorized', 401, ERROR_CODES.UNAUTHORIZED);
  }

  const parsed = matchIdParamSchema.safeParse(req.params);

  if (!parsed.success) {
    throw new ApiError(formatZodIssues(parsed.error), 400, ERROR_CODES.VALIDATION_ERROR);
  }

  const detail = await getMatchDetail(req.userId, parsed.data.id);

  res.status(200).json({
    success: true,
    data: detail,
  });
}
