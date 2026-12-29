import type { BattleInviteView } from '@seabattle/game-protocol';

import { describe, expect, it } from 'vitest';

import { selectIncomingBattleInviteQueue } from './selectIncomingBattleInviteQueue';

const NOW = Date.parse('2026-12-29T12:00:00.000Z');

function makeInvite(id: string, createdAt: string, overrides: Partial<BattleInviteView> = {}): BattleInviteView {
  return {
    id,
    roomCode: 'ABCDEFGH',
    initiator: { userId: `u-${id}`, displayName: id },
    invitee: { userId: 'me', displayName: 'Я' },
    status: 'PENDING',
    createdAt,
    expiresAt: new Date(NOW + 60_000).toISOString(),
    respondedAt: null,
    version: 0,
    ...overrides,
  };
}

describe('selectIncomingBattleInviteQueue', () => {
  it('filters non-PENDING, expired and invalid expiresAt and sorts by createdAt then id', () => {
    const a = makeInvite('b', '2026-12-29T10:00:00.000Z');
    const sameTimeEarlierId = makeInvite('a', '2026-12-29T10:00:00.000Z');
    const older = makeInvite('old', '2026-12-29T09:00:00.000Z');
    const expired = makeInvite('exp', '2026-12-29T08:00:00.000Z', {
      expiresAt: new Date(NOW).toISOString(),
    });
    const badDate = makeInvite('bad', '2026-12-29T08:30:00.000Z', { expiresAt: 'invalid' });
    const cancelled = makeInvite('can', '2026-12-29T07:00:00.000Z', { status: 'CANCELLED' });

    const queue = selectIncomingBattleInviteQueue(
      { b: a, a: sameTimeEarlierId, old: older, exp: expired, bad: badDate, can: cancelled },
      NOW,
    );

    expect(queue.map((item) => item.id)).toEqual(['old', 'a', 'b']);
  });

  it('pins given invite to the front without duplicates and handles null pin', () => {
    const first = makeInvite('inv-1', '2026-12-29T10:00:00.000Z');
    const second = makeInvite('inv-2', '2026-12-29T10:00:10.000Z');
    const cached = { 'inv-1': first, 'inv-2': second };

    expect(selectIncomingBattleInviteQueue(cached, NOW, second).map((i) => i.id)).toEqual(['inv-2', 'inv-1']);

    const removedFirst = makeInvite('inv-removed', '2026-12-29T09:00:00.000Z');
    expect(selectIncomingBattleInviteQueue(cached, NOW, removedFirst).map((i) => i.id)).toEqual([
      'inv-removed',
      'inv-1',
      'inv-2',
    ]);

    expect(selectIncomingBattleInviteQueue(cached, NOW, null)).toHaveLength(2);
  });
});
