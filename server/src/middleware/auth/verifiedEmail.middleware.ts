import type { Request, Response, NextFunction } from 'express';

import { ERROR_CODES } from '@seabattle/game-protocol';

import { env } from '../../config/env.js';
import { EMAIL_VERIFICATION_REQUIRED_MESSAGE, isEmailVerified } from '../../services/user/user.service.js';
import { ApiError } from '../../utils/ApiError.js';

export async function verifiedEmailMiddleware(req: Request, _res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.userId) {
      throw new ApiError('Unauthorized', 401);
    }

    if (!env.AUTH_BYPASS && !(await isEmailVerified(req.userId))) {
      throw new ApiError(EMAIL_VERIFICATION_REQUIRED_MESSAGE, 403, ERROR_CODES.EMAIL_NOT_VERIFIED);
    }

    next();
  } catch (error) {
    next(error);
  }
}
