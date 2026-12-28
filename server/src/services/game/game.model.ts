import type { Prisma } from '../../generated/prisma/client.js';

export const gameInclude = {
  player1: {
    select: { id: true, email: true, displayName: true },
  },
  player2: {
    select: { id: true, email: true, displayName: true },
  },
  winner: {
    select: { id: true, email: true, displayName: true },
  },
} as const satisfies Prisma.GameInclude;

export type GameWithPlayers = Prisma.GameGetPayload<{ include: typeof gameInclude }>;
