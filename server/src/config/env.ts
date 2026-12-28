import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().positive().default(3001),
  DATABASE_URL: z.string().min(1),
  CLIENT_ORIGIN: z.string().url().default('http://localhost:8080'),
  APP_URL: z.string().url().default('http://localhost:8080'),
  LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error']).default('info'),
  API_VERSION: z.string().min(1).default('v1'),
  BUILD_ID: z.string().trim().min(1).optional(),
  RAILWAY_GIT_COMMIT_SHA: z.string().trim().min(1).optional(),
  JWT_ACCESS_SECRET: z.string().min(32),
  ACCESS_TOKEN_TTL_SECONDS: z.coerce.number().int().positive().default(900),
  REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().positive().default(7),
  MAIL_PROVIDER: z.enum(['console', 'smtp', 'resend']).default('console'),
  MAIL_FROM: z.string().min(1).default('Seabattle <no-reply@seabattle.local>'),
  MAIL_SMTP_URL: z.string().url().default('smtp://localhost:1025'),
  MAIL_API_KEY: z.string().min(1).optional(),
  PRESENCE_GRACE_PERIOD_MS: z.coerce.number().int().positive().default(30_000),
  BATTLE_INVITE_TTL_MS: z.coerce.number().int().positive().default(60_000),
  AUTH_BYPASS: z
    .string()
    .optional()
    .default('false')
    .transform((value) => value === 'true'),
});

export type Env = z.infer<typeof envSchema>;

export const env: Env = envSchema.parse(process.env);
