import { z } from 'zod';

import { liveMatchSideSchema } from '../services/game/liveMatch.js';

function boundedIntParam(defaultValue: number, maxValue: number) {
  return z.preprocess(
    (value) =>
      value === undefined
        ? defaultValue
        : typeof value === 'string' && /^\d+$/.test(value.trim())
          ? Number(value.trim())
          : value,
    z.number().int().min(1).max(maxValue),
  );
}

export const paginationQuerySchema = z.object({
  page: boundedIntParam(1, Number.MAX_SAFE_INTEGER),
  limit: boundedIntParam(20, 100),
});

export const matchListQuerySchema = paginationQuerySchema.extend({
  result: z.enum(['win', 'loss']).optional(),
  opponent: z.string().trim().min(1).max(60).optional(),
  mode: z.enum(['ONLINE', 'AI']).optional(),
  from: z.iso.datetime().optional(),
  to: z.iso.datetime().optional(),
});

export const matchIdParamSchema = z.object({
  id: z.string().trim().min(1).max(128),
});

export const aiMatchCompletionSchema = z
  .object({
    clientMatchId: z.uuid(),
    aiDifficulty: z.enum(['easy', 'medium', 'hard']),
    startedAt: z.iso.datetime(),
    finishedAt: z.iso.datetime(),
    result: z.enum(['win', 'loss']),
    you: liveMatchSideSchema,
    ai: liveMatchSideSchema,
  })
  .superRefine((value, context) => {
    if (Date.parse(value.finishedAt) < Date.parse(value.startedAt)) {
      context.addIssue({
        code: 'custom',
        path: ['finishedAt'],
        message: 'finishedAt must not be before startedAt',
      });
    }
  });

export type AiMatchCompletionInput = z.infer<typeof aiMatchCompletionSchema>;
