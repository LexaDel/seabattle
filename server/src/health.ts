import type { Request, Response } from 'express';

import pkg from '../package.json' with { type: 'json' };

export function healthHandler(_request: Request, response: Response): void {
  response.status(200).json({
    success: true,
    data: {
      status: 'ok',
      version: pkg.version,
      timestamp: new Date().toISOString(),
    },
  });
}
