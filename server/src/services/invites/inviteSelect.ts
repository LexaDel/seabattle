import type { Prisma } from '../../generated/prisma/client.js';

export const inviteUserSelect = {
  id: true,
  displayName: true,
} as const;

export const inviteWithPartiesSelect = {
  id: true,
  initiatorId: true,
  inviteeId: true,
  gameId: true,
  status: true,
  createdAt: true,
  expiresAt: true,
  respondedAt: true,
  version: true,
  initiator: { select: inviteUserSelect },
  invitee: { select: inviteUserSelect },
  game: {
    select: {
      id: true,
      roomCode: true,
      status: true,
      expiresAt: true,
      player1Id: true,
      player2Id: true,
    },
  },
} as const;

export type InviteWithPartiesRecord = Prisma.BattleInviteGetPayload<{ select: typeof inviteWithPartiesSelect }>;
