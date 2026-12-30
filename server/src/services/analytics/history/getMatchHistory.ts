import type { Prisma, PrismaClient } from '../../../generated/prisma/client.js';
import type { MatchListFilters, MatchListResult } from './model.js';

import { prisma as defaultPrisma } from '../../../prisma.js';
import { historyParticipantSelect } from './historySelect.js';
import { toMatchSummary } from './toMatchSummary.js';

export async function getMatchHistory(
  userId: string,
  filters: MatchListFilters,
  client: PrismaClient = defaultPrisma,
): Promise<MatchListResult> {
  const where = buildHistoryWhere(userId, filters);
  const skip = (filters.page - 1) * filters.limit;

  const [rows, total] = await Promise.all([
    client.matchParticipant.findMany({
      where,
      orderBy: [{ finishedAt: 'desc' }, { matchId: 'desc' }],
      skip,
      take: filters.limit,
      select: historyParticipantSelect,
    }),
    client.matchParticipant.count({ where }),
  ]);

  return {
    items: rows.map((row) => toMatchSummary(userId, row)),
    pagination: {
      page: filters.page,
      limit: filters.limit,
      total,
      totalPages: Math.ceil(total / filters.limit),
    },
  };
}

// Prisma `equals` + `mode: 'insensitive'` compiles to SQL `ILIKE` on PostgreSQL,
// where `%`, `_` are wildcards and `\` is the default escape character.
function escapeLikePattern(value: string): string {
  return value.replace(/[\\%_]/g, '\\$&');
}

function buildHistoryWhere(userId: string, filters: MatchListFilters): Prisma.MatchParticipantWhereInput {
  const where: Prisma.MatchParticipantWhereInput = { userId };

  if (filters.result !== undefined) {
    where.result = filters.result === 'win' ? 'WIN' : 'LOSS';
  }

  if (filters.from !== undefined || filters.to !== undefined) {
    where.finishedAt = {};

    if (filters.from !== undefined) {
      where.finishedAt.gte = new Date(filters.from);
    }

    if (filters.to !== undefined) {
      where.finishedAt.lt = new Date(filters.to);
    }
  }

  const matchWhere: Prisma.MatchWhereInput = {};

  if (filters.mode !== undefined) {
    matchWhere.mode = filters.mode;
  }

  if (filters.opponent !== undefined) {
    matchWhere.participants = {
      some: {
        userId: { not: userId },
        user: {
          displayName: {
            equals: escapeLikePattern(filters.opponent),
            mode: 'insensitive',
          },
        },
      },
    };
  }

  if (Object.keys(matchWhere).length > 0) {
    where.match = matchWhere;
  }

  return where;
}
