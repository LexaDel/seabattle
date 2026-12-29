import { z } from 'zod';

import { parsePayload } from '../parsePayload';
import { roomCodeSchema } from '../room/room.schemas';

export const inviteSendPayloadSchema = z
  .object({
    roomCode: roomCodeSchema,
    inviteeId: z.string().trim().min(1).max(128),
  })
  .strict();

export const inviteIdPayloadSchema = z
  .object({
    inviteId: z.string().trim().min(1).max(128),
  })
  .strict();

export const battleInviteStatusSchema = z.enum(['PENDING', 'ACCEPTED', 'DECLINED', 'CANCELLED', 'EXPIRED']);

export const battleInviteUserRefSchema = z
  .object({
    userId: z.string().min(1),
    displayName: z.string().min(1),
  })
  .strict();

export const battleInviteViewSchema = z
  .object({
    id: z.string().min(1),
    roomCode: z.string().min(1),
    initiator: battleInviteUserRefSchema,
    invitee: battleInviteUserRefSchema,
    status: battleInviteStatusSchema,
    createdAt: z.iso.datetime(),
    expiresAt: z.iso.datetime(),
    respondedAt: z.iso.datetime().nullable(),
    version: z.number().int().nonnegative(),
  })
  .strict();

export const battleInviteEventPayloadSchema = z
  .object({
    invite: battleInviteViewSchema,
  })
  .strict();

export const inviteSyncPayloadSchema = z.object({}).strict();

export const battleInviteSyncResultSchema = z
  .object({
    incoming: z.array(battleInviteViewSchema).max(100),
    outgoing: z.array(battleInviteViewSchema).max(100),
  })
  .strict();

export type InviteSendPayload = z.infer<typeof inviteSendPayloadSchema>;
export type InviteIdPayload = z.infer<typeof inviteIdPayloadSchema>;
export type BattleInviteStatusView = z.infer<typeof battleInviteStatusSchema>;
export type BattleInviteView = z.infer<typeof battleInviteViewSchema>;
export type BattleInviteEventPayload = z.infer<typeof battleInviteEventPayloadSchema>;
export type InviteSyncPayload = z.infer<typeof inviteSyncPayloadSchema>;
export type BattleInviteSyncResult = z.infer<typeof battleInviteSyncResultSchema>;

export function parseInviteSendPayload(payload: unknown): InviteSendPayload {
  return parsePayload(inviteSendPayloadSchema, payload);
}

export function parseInviteIdPayload(payload: unknown): InviteIdPayload {
  return parsePayload(inviteIdPayloadSchema, payload);
}

export function parseInviteSyncPayload(payload: unknown): InviteSyncPayload {
  return parsePayload(inviteSyncPayloadSchema, payload ?? {});
}
