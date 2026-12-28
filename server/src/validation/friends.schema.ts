import { z } from 'zod';

export const sendFriendRequestBodySchema = z.strictObject({
  displayName: z.string().trim().min(1).max(30),
});

export const friendRequestParamsSchema = z.object({
  id: z.string().trim().min(1).max(128),
});

export const friendUserParamsSchema = z.object({
  userId: z.string().trim().min(1).max(128),
});

export const presenceModeBodySchema = z.strictObject({
  mode: z.enum(['AUTO', 'INVISIBLE']),
});
