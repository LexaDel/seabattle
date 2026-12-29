import type { BattleInviteView } from '@seabattle/game-protocol';

import { describe, expect, it } from 'vitest';

import { getNextIncomingInviteExpiryMs } from './getNextIncomingInviteExpiryMs';

function item(id: string, expiresAt: string, status: BattleInviteView['status'] = 'PENDING'): BattleInviteView {
  return {
    id,
    roomCode: 'ABCDEFGH',
    initiator: { userId: 'u1', displayName: 'A' },
    invitee: { userId: 'me', displayName: 'Я' },
    status,
    createdAt: '2026-12-29T10:00:00.000Z',
    expiresAt,
    respondedAt: null,
    version: 0,
  };
}

describe('getNextIncomingInviteExpiryMs', () => {
  it('returns earliest valid PENDING expiry and ignores non-PENDING or invalid dates', () => {
    expect(getNextIncomingInviteExpiryMs({})).toBeNull();
    expect(
      getNextIncomingInviteExpiryMs({
        bad: item('bad', 'nope'),
        fin: item('fin', '2026-12-29T10:00:00.000Z', 'DECLINED'),
      }),
    ).toBeNull();

    expect(
      getNextIncomingInviteExpiryMs({
        later: item('later', '2026-12-29T10:05:00.000Z'),
        sooner: item('sooner', '2026-12-29T10:02:00.000Z'),
        bad: item('bad', 'nope'),
        fin: item('fin', '2026-12-29T10:00:30.000Z', 'CANCELLED'),
      }),
    ).toBe(Date.parse('2026-12-29T10:02:00.000Z'));
  });
});
