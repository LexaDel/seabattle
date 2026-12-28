import type { Request, Response } from 'express';

import pkg from '../package.json' with { type: 'json' };
import { env } from './config/env.js';

export function healthHandler(_request: Request, response: Response): void {
  response.status(200).json({
    success: true,
    data: {
      status: 'ok',
      version: pkg.version,
      buildId: env.BUILD_ID ?? env.RAILWAY_GIT_COMMIT_SHA ?? pkg.version,
      timestamp: new Date().toISOString(),
    },
  });
}
