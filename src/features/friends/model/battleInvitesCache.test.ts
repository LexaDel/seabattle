import type { BattleInviteView } from '@seabattle/game-protocol';

import { QueryClient } from '@tanstack/react-query';
import { describe, expect, it } from 'vitest';

import {
  applyBattleInviteSyncSnapshot,
  applyIncomingBattleInvite,
  applyOutgoingBattleInvite,
  BATTLE_INVITES_QUERY_KEY,
  EMPTY_BATTLE_INVITES_CACHE,
  removeIncomingBattleInvite,
} from './battleInvitesCache';
import { updateBattleInvitesCache } from './battleInvitesCache/updateBattleInvitesCache';

function makeInvite(
  id: string,
  status: BattleInviteView['status'] = 'PENDING',
  createdAt = '2026-12-29T10:00:00.000Z',
): BattleInviteView {
  return {
    id,
    roomCode: 'ROOM0001',
    initiator: { userId: 'u-a', displayName: 'A' },
    invitee: { userId: 'u-b', displayName: 'B' },
    status,
    createdAt,
    expiresAt: '2026-12-29T10:01:00.000Z',
    respondedAt: status === 'PENDING' ? null : '2026-12-29T10:00:30.000Z',
    version: status === 'PENDING' ? 0 : 1,
  };
}

describe('battleInvitesCache helpers', () => {
  it('applyIncomingBattleInvite upserts PENDING and removes non-PENDING without mutating previous state', () => {
    const qc = new QueryClient();
    applyIncomingBattleInvite(qc, makeInvite('i1'));
    const first = qc.getQueryData(BATTLE_INVITES_QUERY_KEY);
    expect(first).toHaveProperty(['incoming', 'i1']);

    applyIncomingBattleInvite(qc, makeInvite('i1', 'DECLINED'));
    const after = qc.getQueryData<typeof EMPTY_BATTLE_INVITES_CACHE>(BATTLE_INVITES_QUERY_KEY);
    expect(after?.incoming['i1']).toBeUndefined();
    expect(first).toHaveProperty(['incoming', 'i1']);
  });

  it('applyOutgoingBattleInvite upserts and prunes to at most 20 latest entries', () => {
    const qc = new QueryClient();
    for (let i = 0; i < 25; i += 1) {
      const iso = new Date(Date.parse('2026-12-29T10:00:00.000Z') + i * 1000).toISOString();
      applyOutgoingBattleInvite(qc, makeInvite(`out-${i}`, 'DECLINED', iso));
    }
    const cache = qc.getQueryData<typeof EMPTY_BATTLE_INVITES_CACHE>(BATTLE_INVITES_QUERY_KEY);
    expect(Object.keys(cache?.outgoing ?? {})).toHaveLength(20);
    expect(cache?.outgoing['out-24']).toBeDefined();
    expect(cache?.outgoing['out-0']).toBeUndefined();
  });

  it('applyBattleInviteSyncSnapshot reconciles live PENDING sets and respects protected ids, versions and non-PENDING outgoing', () => {
    const qc = new QueryClient();
    applyIncomingBattleInvite(qc, makeInvite('stale-in'));
    applyIncomingBattleInvite(qc, { ...makeInvite('keep-in'), version: 2 });
    applyIncomingBattleInvite(qc, makeInvite('protected-new'));

    const outBase = {
      ...makeInvite('out-base'),
      initiator: { userId: 'u-b', displayName: 'B' },
      invitee: { userId: 'u-a', displayName: 'A' },
    };
    applyOutgoingBattleInvite(qc, { ...outBase, id: 'out-stale' });
    applyOutgoingBattleInvite(qc, { ...outBase, id: 'out-terminal', status: 'DECLINED', version: 1 });
    applyOutgoingBattleInvite(qc, { ...outBase, id: 'out-version', version: 3 });
    applyOutgoingBattleInvite(qc, { ...outBase, id: 'out-protected-local' });

    const foreignIn = { ...makeInvite('foreign'), invitee: { userId: 'u-other', displayName: 'Other' } };
    const foreignOut = { ...outBase, id: 'out-foreign', initiator: { userId: 'u-other', displayName: 'Other' } };
    applyBattleInviteSyncSnapshot(
      qc,
      {
        incoming: [
          makeInvite('keep-in'),
          makeInvite('from-snapshot'),
          makeInvite('from-snapshot'),
          makeInvite('protected-cancelled-in-snapshot'),
          makeInvite('non-pending-snap', 'CANCELLED'),
          foreignIn,
        ],
        outgoing: [{ ...outBase, id: 'out-from-snapshot' }, { ...outBase, id: 'out-version', version: 1 }, foreignOut],
      },
      'u-b',
      {
        incoming: new Set(['protected-new', 'protected-cancelled-in-snapshot']),
        outgoing: new Set(['out-protected-local']),
      },
    );

    const cache = qc.getQueryData<typeof EMPTY_BATTLE_INVITES_CACHE>(BATTLE_INVITES_QUERY_KEY)!;
    expect(Object.keys(cache.incoming).toSorted()).toEqual(['from-snapshot', 'keep-in', 'protected-new']);
    expect(cache.incoming['keep-in'].version).toBe(2);
    expect(Object.keys(cache.outgoing).toSorted()).toEqual([
      'out-from-snapshot',
      'out-protected-local',
      'out-terminal',
      'out-version',
    ]);
    expect(cache.outgoing['out-version'].version).toBe(3);
  });

  it('updateBattleInvitesCache recovers from non-cache existing value and noop-safe undefined current', () => {
    const qc = new QueryClient();
    qc.setQueryData(BATTLE_INVITES_QUERY_KEY, 'corrupted-value');
    updateBattleInvitesCache(qc, (current) => ({ ...current, incoming: { x: makeInvite('x') } }));
    const cache = qc.getQueryData<typeof EMPTY_BATTLE_INVITES_CACHE>(BATTLE_INVITES_QUERY_KEY);
    expect(cache?.incoming.x).toBeDefined();
    expect(cache?.outgoing).toEqual({});
    expect(qc.getQueryData(BATTLE_INVITES_QUERY_KEY)).toBeDefined();
  });

  it('applyIncomingBattleInvite ignores stale PENDING pushes with lower version after reconnect', () => {
    const qc = new QueryClient();
    const newer = { ...makeInvite('i1'), version: 3, initiator: { userId: 'u-a', displayName: 'Newer' } };
    applyIncomingBattleInvite(qc, newer);

    const stale = { ...makeInvite('i1'), version: 1, initiator: { userId: 'u-a', displayName: 'Stale' } };
    applyIncomingBattleInvite(qc, stale);

    const cache = qc.getQueryData<typeof EMPTY_BATTLE_INVITES_CACHE>(BATTLE_INVITES_QUERY_KEY);
    expect(cache?.incoming.i1.version).toBe(3);
    expect(cache?.incoming.i1.initiator.displayName).toBe('Newer');
    expect(Object.keys(cache?.incoming ?? {})).toHaveLength(1);

    applyIncomingBattleInvite(qc, { ...newer, version: 3 });
    expect(
      qc.getQueryData<typeof EMPTY_BATTLE_INVITES_CACHE>(BATTLE_INVITES_QUERY_KEY)?.incoming.i1.initiator.displayName,
    ).toBe('Newer');
  });

  it('removeIncomingBattleInvite removes only the target id and is a noop for missing id', () => {
    const qc = new QueryClient();
    applyIncomingBattleInvite(qc, makeInvite('keep'));
    applyIncomingBattleInvite(qc, makeInvite('drop'));

    removeIncomingBattleInvite(qc, 'drop');
    const afterDrop = qc.getQueryData<typeof EMPTY_BATTLE_INVITES_CACHE>(BATTLE_INVITES_QUERY_KEY);
    expect(afterDrop?.incoming.drop).toBeUndefined();
    expect(afterDrop?.incoming.keep).toBeDefined();

    removeIncomingBattleInvite(qc, 'missing');
    expect(qc.getQueryData<typeof EMPTY_BATTLE_INVITES_CACHE>(BATTLE_INVITES_QUERY_KEY)).toBe(afterDrop);
  });
});
