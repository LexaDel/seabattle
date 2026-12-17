import type { Env } from './env.js';

const LOCAL_ORIGIN_PATTERN = /^https?:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?$/;

export function getCorsOrigin(nodeEnv: Env['NODE_ENV'], clientOrigin: string): string | RegExp {
  return nodeEnv === 'development' ? LOCAL_ORIGIN_PATTERN : clientOrigin;
}
