import { Request, Response, NextFunction } from 'express';

import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';

export function authMiddleware(req: Request, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;

  if (!authHeader?.startsWith('Bearer ')) {
    throw new ApiError('Unauthorized: Missing or invalid token', 401);
  }

  if (env.AUTH_BYPASS) {
    return next();
  }

  throw new ApiError('Authentication not implemented', 501);
}
