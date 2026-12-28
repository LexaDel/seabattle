import { z } from 'zod';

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
  from: z.iso.datetime().optional(),
  to: z.iso.datetime().optional(),
});

export const matchIdParamSchema = z.object({
  id: z.string().trim().min(1).max(128),
});
