import type { Request, Response, NextFunction } from 'express';

import jwt from 'jsonwebtoken';

import { env } from '../../config/env.js';
import { ApiError } from '../../utils/ApiError.js';

export function authMiddleware(req: Request, _res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;

  if (!authHeader?.startsWith('Bearer ')) {
    throw new ApiError('Unauthorized', 401);
  }

  if (env.AUTH_BYPASS) {
    req.userId = 'bypass-user-id';
    next();
    return;
  }

  const token = authHeader.slice(7);

  try {
    const payload = jwt.verify(token, env.JWT_ACCESS_SECRET) as { userId: string };

    req.userId = payload.userId;
    next();
  } catch {
    throw new ApiError('Unauthorized', 401);
  }
}
