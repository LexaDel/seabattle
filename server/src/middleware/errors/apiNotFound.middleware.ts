import type { NextFunction, Request, Response } from 'express';

import { ERROR_CODES } from '@seabattle/game-protocol';

export function apiNotFoundMiddleware(_req: Request, res: Response, _next: NextFunction): void {
  res.status(404).json({
    success: false,
    status: 404,
    code: ERROR_CODES.NOT_FOUND,
    message: 'API route not found',
  });
}
