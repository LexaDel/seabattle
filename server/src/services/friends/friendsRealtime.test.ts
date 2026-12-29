import {
  battleInviteViewSchema,
  FRIENDS_EVENTS,
  friendRequestEventPayloadSchema,
  friendsFriendRemovedPayloadSchema,
} from '@seabattle/game-protocol';
import { describe, expect, it, vi } from 'vitest';

import type { PrismaClient } from '../../generated/prisma/client.js';
import type { FriendRequestRecord } from './friendSelect.js';

import { acceptFriendRequest } from './acceptFriendRequest.js';
import { declineFriendRequest } from './declineFriendRequest.js';
import { createFriendsRealtimeNotifier, type FriendsRealtimeNotifier } from './friendsNotifier.js';
import { removeFriend } from './removeFriend.js';
import { sendFriendRequest } from './sendFriendRequest.js';

function requestRow(overrides: Partial<FriendRequestRecord> = {}): FriendRequestRecord {
  return {
    id: 'req-rt-1',
    senderId: 'u-sender',
    receiverId: 'u-receiver',
    status: 'PENDING',
    createdAt: new Date('2026-12-28T10:00:00.000Z'),
    updatedAt: new Date('2026-12-28T10:00:00.000Z'),
    respondedAt: null,
    sender: { id: 'u-sender', displayName: 'Sender' },
    receiver: { id: 'u-receiver', displayName: 'Receiver' },
    ...overrides,
  };
}

function makeServiceDb() {
  const battleInviteRows = [
    {
      id: 'bi-ab',
      version: 0,
      status: 'PENDING',
      createdAt: new Date('2026-12-28T11:30:00.000Z'),
      expiresAt: new Date('2026-12-28T11:31:00.000Z'),
      initiatorId: 'u-a',
      inviteeId: 'u-b',
      initiator: { id: 'u-a', displayName: 'A' },
      invitee: { id: 'u-b', displayName: 'B' },
      game: { roomCode: 'ROOM1111' },
    },
    {
      id: 'bi-ba',
      version: 3,
      status: 'PENDING',
      createdAt: new Date('2026-12-28T11:32:00.000Z'),
      expiresAt: new Date('2026-12-28T11:33:00.000Z'),
      initiatorId: 'u-b',
      inviteeId: 'u-a',
      initiator: { id: 'u-b', displayName: 'B' },
      invitee: { id: 'u-a', displayName: 'A' },
      game: { roomCode: 'ROOM2222' },
    },
  ];
  const db = {
    $queryRaw: vi.fn(async () => [{ id: 'u-receiver' }]),
    friendRequest: {
      findFirst: vi.fn(async () => null),
      findUnique: vi.fn(async () => null),
      findUniqueOrThrow: vi.fn(async () => requestRow({ status: 'DECLINED', respondedAt: new Date() })),
      create: vi.fn(async () => requestRow()),
      updateMany: vi.fn(async () => ({ count: 1 })),
    },
    friendship: {
      findUnique: vi.fn(async () => null),
      upsert: vi.fn(async () => ({
        id: 'fs-1',
        userLowId: 'u-receiver',
        userHighId: 'u-sender',
        createdAt: new Date('2026-12-28T11:00:00.000Z'),
        lowUser: { id: 'u-receiver', displayName: 'Receiver' },
        highUser: { id: 'u-sender', displayName: 'Sender' },
      })),
      deleteMany: vi.fn(async () => ({ count: 1 })),
    },
    battleInvite: {
      findMany: vi.fn(async (args?: { where?: { status?: string; id?: { in: string[] } } }) => {
        const where = args?.where ?? {};
        return battleInviteRows
          .filter(
            (row) =>
              (where.status === undefined || row.status === where.status) &&
              (where.id?.in === undefined || where.id.in.includes(row.id)),
          )
          .map((row) => ({ ...row }));
      }),
      updateMany: vi.fn(
        async (args: { where: { status?: string; id?: { in: string[] } }; data: { status: string } }) => {
          let count = 0;
          for (const row of battleInviteRows) {
            const { where } = args;
            if (
              (where.status === undefined || row.status === where.status) &&
              (where.id?.in === undefined || where.id.in.includes(row.id))
            ) {
              row.status = args.data.status;
              row.version += 1;
              count += 1;
            }
          }
          return { count };
        },
      ),
    },
    $transaction: vi.fn(async (cb: (tx: unknown) => unknown) => cb(db)),
  };
  return db;
}

function makeMockNotifier(): FriendsRealtimeNotifier & {
  requestNew: ReturnType<typeof vi.fn>;
  requestUpdated: ReturnType<typeof vi.fn>;
  friendRemoved: ReturnType<typeof vi.fn>;
} {
  return { requestNew: vi.fn(), requestUpdated: vi.fn(), friendRemoved: vi.fn() };
}

describe('friends realtime push (schema-validated payloads and post-commit dispatch)', () => {
  it('createFriendsRealtimeNotifier emits exact payloads to exact recipients and matches protocol schemas', () => {
    const emitToUser = vi.fn();
    const notifier = createFriendsRealtimeNotifier(emitToUser);
    const reqView = requestRow();

    notifier.requestNew({
      id: reqView.id,
      sender: { userId: reqView.sender.id, displayName: reqView.sender.displayName },
      receiver: { userId: reqView.receiver.id, displayName: reqView.receiver.displayName },
      status: 'PENDING',
      createdAt: reqView.createdAt.toISOString(),
      updatedAt: reqView.updatedAt.toISOString(),
      respondedAt: null,
    });
    expect(emitToUser).toHaveBeenCalledTimes(1);
    expect(emitToUser).toHaveBeenCalledWith(
      'u-receiver',
      FRIENDS_EVENTS.REQUEST_NEW,
      expect.objectContaining({ request: expect.objectContaining({ id: 'req-rt-1' }) }),
    );
    expect(friendRequestEventPayloadSchema.safeParse(emitToUser.mock.calls[0]?.[2]).success).toBe(true);

    emitToUser.mockClear();
    notifier.requestUpdated({
      id: reqView.id,
      sender: { userId: 'u-sender', displayName: 'Sender' },
      receiver: { userId: 'u-receiver', displayName: 'Receiver' },
      status: 'ACCEPTED',
      createdAt: reqView.createdAt.toISOString(),
      updatedAt: reqView.updatedAt.toISOString(),
      respondedAt: reqView.createdAt.toISOString(),
    });
    expect(emitToUser.mock.calls.map((call) => call[0]).toSorted()).toEqual(['u-receiver', 'u-sender']);
    expect(emitToUser.mock.calls[0]?.[1]).toBe(FRIENDS_EVENTS.REQUEST_UPDATED);
    expect(friendRequestEventPayloadSchema.safeParse(emitToUser.mock.calls[0]?.[2]).success).toBe(true);

    emitToUser.mockClear();
    notifier.friendRemoved('u-a', 'u-b');
    expect(emitToUser).toHaveBeenCalledWith('u-a', FRIENDS_EVENTS.FRIEND_REMOVED, { friendId: 'u-b' });
    expect(friendsFriendRemovedPayloadSchema.safeParse(emitToUser.mock.calls[0]?.[2]).success).toBe(true);
  });

  it('sendFriendRequest notifies only on new or auto-accepted requests, never on idempotent replay or rollback', async () => {
    const db = makeServiceDb();
    const notifier = makeMockNotifier();
    db.$queryRaw.mockImplementation(async (strings: TemplateStringsArray, ...values: unknown[]) =>
      strings.join(' ').includes('LOWER(display_name)') ? [{ id: 'u-receiver' }] : [{ id: values[0] }],
    );

    // created -> requestNew
    await sendFriendRequest('u-sender', 'Receiver', db as unknown as PrismaClient, notifier);
    expect(notifier.requestNew).toHaveBeenCalledTimes(1);
    expect(notifier.requestUpdated).not.toHaveBeenCalled();

    // own repeat -> no notifications
    db.friendRequest.findFirst.mockResolvedValueOnce(requestRow({ senderId: 'u-sender' }));
    await sendFriendRequest('u-sender', 'Receiver', db as unknown as PrismaClient, notifier);
    expect(notifier.requestNew).toHaveBeenCalledTimes(1);

    // cross auto-accept -> requestUpdated
    db.friendRequest.findFirst.mockResolvedValueOnce(requestRow({ senderId: 'u-receiver', receiverId: 'u-sender' }));
    await sendFriendRequest('u-sender', 'Receiver', db as unknown as PrismaClient, notifier);
    expect(notifier.requestUpdated).toHaveBeenCalledTimes(1);
    expect(notifier.requestUpdated.mock.calls[0]?.[0]).toMatchObject({ status: 'ACCEPTED' });

    // rollback ($transaction rejects) -> no push dispatched
    notifier.requestNew.mockClear();
    notifier.requestUpdated.mockClear();
    db.$transaction.mockRejectedValueOnce(new Error('tx aborted'));
    await expect(sendFriendRequest('u-sender', 'Receiver', db as unknown as PrismaClient, notifier)).rejects.toThrow(
      'tx aborted',
    );
    expect(notifier.requestNew).not.toHaveBeenCalled();
    expect(notifier.requestUpdated).not.toHaveBeenCalled();
  });

  it('acceptFriendRequest and declineFriendRequest notify requestUpdated only on fresh transitions', async () => {
    const db = makeServiceDb();
    const notifier = makeMockNotifier();

    db.friendRequest.findFirst.mockResolvedValueOnce({ id: 'req-1', status: 'PENDING', senderId: 'u-sender' } as never);
    await acceptFriendRequest('u-receiver', 'req-1', db as unknown as PrismaClient, notifier);
    expect(notifier.requestUpdated).toHaveBeenCalledTimes(1);

    // repeated accept (ACCEPTED path) -> no extra notification
    db.friendRequest.findFirst.mockReset().mockResolvedValue({ id: 'req-1', status: 'ACCEPTED', senderId: 'u-sender' });
    db.friendship.findUnique.mockResolvedValueOnce({
      id: 'fs-1',
      userLowId: 'u-receiver',
      userHighId: 'u-sender',
      createdAt: new Date('2026-12-28T11:00:00.000Z'),
      lowUser: { id: 'u-receiver', displayName: 'Receiver' },
      highUser: { id: 'u-sender', displayName: 'Sender' },
    } as never);
    await acceptFriendRequest('u-receiver', 'req-1', db as unknown as PrismaClient, notifier);
    expect(notifier.requestUpdated).toHaveBeenCalledTimes(1);

    // decline fresh -> 1 notification, repeat -> none
    notifier.requestUpdated.mockClear();
    db.friendRequest.findFirst
      .mockReset()
      .mockResolvedValue(
        requestRow({ id: 'req-1', status: 'DECLINED', respondedAt: new Date('2026-12-28T10:30:00.000Z') }),
      )
      .mockResolvedValueOnce(requestRow({ id: 'req-1', status: 'PENDING' }));
    db.friendRequest.updateMany.mockResolvedValueOnce({ count: 1 });
    await declineFriendRequest('u-receiver', 'req-1', db as unknown as PrismaClient, notifier);
    expect(notifier.requestUpdated).toHaveBeenCalledTimes(1);

    await declineFriendRequest('u-receiver', 'req-1', db as unknown as PrismaClient, notifier);
    expect(notifier.requestUpdated).toHaveBeenCalledTimes(1);
  });

  it('removeFriend cancels PENDING invites both ways in same transaction and passes schema-valid CANCELLED views after commit', async () => {
    const db = makeServiceDb();
    const onCommitted = vi.fn();

    // userLowId/userHighId for 'u-a' and 'u-b': match lock $queryRaw to return rows for lock helper
    db.$queryRaw.mockImplementation(async (strings: TemplateStringsArray, ...values: unknown[]) => {
      void strings;
      return [{ id: values[0] }];
    });
    // Override pending invites to match u-a/u-b ids in the mock data:
    await removeFriend('u-a', 'u-b', db as unknown as PrismaClient, { onCommitted });

    expect(db.friendship.deleteMany).toHaveBeenCalledWith({
      where: { userLowId: 'u-a', userHighId: 'u-b' },
    });
    expect(db.battleInvite.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: 'CANCELLED', version: { increment: 1 } }),
      }),
    );
    expect(onCommitted).toHaveBeenCalledTimes(1);
    const committed = onCommitted.mock.calls[0]?.[0] as {
      deletedFriendshipCount: number;
      cancelledInvites: Array<{ id: string; status: string; version: number }>;
    };
    expect(committed.deletedFriendshipCount).toBe(1);
    expect(committed.cancelledInvites).toHaveLength(2);
    for (const invite of committed.cancelledInvites) {
      expect(invite.status).toBe('CANCELLED');
      expect(battleInviteViewSchema.safeParse(invite).success).toBe(true);
    }
    expect(committed.cancelledInvites[1]?.version).toBe(4); // was version 3 -> +1

    // Concurrent accept won on bi-ab before updateMany: only bi-ba was actually cancelled -> no CANCELLED for bi-ab.
    const concurrentDb = makeServiceDb();
    const concurrentCommitted = vi.fn();
    concurrentDb.$queryRaw.mockImplementation(async (_strings: TemplateStringsArray, ...values: unknown[]) => [
      { id: values[0] },
    ]);
    concurrentDb.battleInvite.findMany
      .mockResolvedValueOnce([
        {
          id: 'bi-ab',
          version: 0,
          createdAt: new Date(),
          expiresAt: new Date(),
          initiator: { id: 'u-a', displayName: 'A' },
          invitee: { id: 'u-b', displayName: 'B' },
          game: { roomCode: 'R1' },
        },
        {
          id: 'bi-ba',
          version: 3,
          createdAt: new Date(),
          expiresAt: new Date(),
          initiator: { id: 'u-b', displayName: 'B' },
          invitee: { id: 'u-a', displayName: 'A' },
          game: { roomCode: 'R2' },
        },
      ] as never)
      .mockResolvedValueOnce([{ id: 'bi-ba', version: 4 }] as never);
    await removeFriend('u-a', 'u-b', concurrentDb as unknown as PrismaClient, { onCommitted: concurrentCommitted });
    expect(concurrentCommitted).toHaveBeenCalledWith(
      expect.objectContaining({
        cancelledInvites: [expect.objectContaining({ id: 'bi-ba', status: 'CANCELLED' })],
      }),
    );

    // Repeat without existing friendship (count 0) -> empty cancelled list still valid; self-delete skips hook.
    db.friendship.deleteMany.mockResolvedValueOnce({ count: 0 });
    db.battleInvite.findMany.mockResolvedValueOnce([]);
    onCommitted.mockClear();
    await removeFriend('u-a', 'u-b', db as unknown as PrismaClient, { onCommitted });
    expect(onCommitted).toHaveBeenCalledWith({ deletedFriendshipCount: 0, cancelledInvites: [] });

    onCommitted.mockClear();
    await removeFriend('u-a', 'u-a', db as unknown as PrismaClient, { onCommitted });
    expect(onCommitted).not.toHaveBeenCalled();
  });
});
