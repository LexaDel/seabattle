import { z } from 'zod';

import { battleInviteUserRefSchema } from '../invites/invite.schemas';

export const friendsPresenceUpdatedSchema = z
  .object({
    userId: z.string().trim().min(1).max(128),
    online: z.boolean(),
  })
  .strict();

export const friendRequestViewPayloadSchema = z
  .object({
    id: z.string().min(1),
    sender: battleInviteUserRefSchema,
    receiver: battleInviteUserRefSchema,
    status: z.enum(['PENDING', 'ACCEPTED', 'DECLINED', 'CANCELLED']),
    createdAt: z.iso.datetime(),
    updatedAt: z.iso.datetime(),
    respondedAt: z.iso.datetime().nullable(),
  })
  .strict();

export const friendRequestEventPayloadSchema = z
  .object({
    request: friendRequestViewPayloadSchema,
  })
  .strict();

export const friendsFriendRemovedPayloadSchema = z
  .object({
    friendId: z.string().min(1),
  })
  .strict();

export type FriendsPresenceUpdatedPayload = z.infer<typeof friendsPresenceUpdatedSchema>;
export type FriendRequestEventPayload = z.infer<typeof friendRequestEventPayloadSchema>;
export type FriendsFriendRemovedPayload = z.infer<typeof friendsFriendRemovedPayloadSchema>;
