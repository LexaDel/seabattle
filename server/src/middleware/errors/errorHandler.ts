import { Request, Response, NextFunction } from 'express';

import { env } from '../../config/env.js';
import { logger } from '../../logger.js';
import { ApiError } from '../../utils/ApiError.js';

export function errorHandler(err: Error | ApiError, req: Request, res: Response, _next: NextFunction): void {
  let error: ApiError;

  if (err instanceof ApiError) {
    error = err;
  } else {
    error = new ApiError(err.message || 'Internal Server Error', 500);
    error.isOperational = false;
  }

  if (!error.isOperational) {
    logger.error(err.message, {
      stack: err.stack,
      path: req.path,
      method: req.method,
    });
  }

  if (res.headersSent) {
    return _next(err);
  }

  const status = error.statusCode || 500;
  const message = error.message || 'Internal Server Error';

  res.status(status).json({
    success: false,
    status,
    code: error.code,
    message,
    ...(env.NODE_ENV === 'development' && { stack: err.stack }),
  });
}
