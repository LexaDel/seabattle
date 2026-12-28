import { ERROR_CODES } from '@seabattle/game-protocol';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { PrismaClient } from '../../generated/prisma/client.js';
import type { FriendRequestRecord, FriendshipPairRecord, FriendshipWithUsersRecord } from './friendSelect.js';

import { defaultPresenceService } from '../presence/index.js';
import { acceptFriendRequest } from './acceptFriendRequest.js';
import { declineFriendRequest } from './declineFriendRequest.js';
import { lockUserPairInOrder } from './friendLocks.js';
import { toFriendView } from './friendMappers.js';
import { getFriendsOverview } from './getFriendsOverview.js';
import { removeFriend } from './removeFriend.js';
import { sendFriendRequest } from './sendFriendRequest.js';
import { setPresenceMode } from './setPresenceMode.js';

function createMockDb() {
  const db = {
    $queryRaw: vi.fn(),
    friendRequest: {
      findFirst: vi.fn(),
      findUnique: vi.fn(),
      findUniqueOrThrow: vi.fn(),
      findMany: vi.fn(),
      create: vi.fn(),
      updateMany: vi.fn(),
    },
    friendship: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
      upsert: vi.fn(),
      deleteMany: vi.fn(),
    },
    battleInvite: {
      findMany: vi.fn(),
      updateMany: vi.fn(),
    },
    user: {
      update: vi.fn(),
    },
    $transaction: vi.fn(),
  };

  db.$queryRaw.mockResolvedValue([]);
  db.friendRequest.findFirst.mockResolvedValue(null);
  db.friendRequest.findUnique.mockResolvedValue(null);
  db.friendRequest.findUniqueOrThrow.mockResolvedValue(null);
  db.friendRequest.findMany.mockResolvedValue([]);
  db.friendRequest.updateMany.mockResolvedValue({ count: 0 });
  db.friendship.findUnique.mockResolvedValue(null);
  db.friendship.findMany.mockResolvedValue([]);
  db.friendship.deleteMany.mockResolvedValue({ count: 0 });
  db.battleInvite.findMany.mockResolvedValue([]);
  db.battleInvite.updateMany.mockResolvedValue({ count: 0 });
  db.user.update.mockResolvedValue({ presenceMode: 'AUTO' });
  db.$transaction.mockImplementation(async (cb: (tx: unknown) => unknown) => cb(db));

  return db;
}

type MockDb = ReturnType<typeof createMockDb>;

function asClient(db: MockDb): PrismaClient {
  return db as unknown as PrismaClient;
}

function mockUserQueries(db: MockDb, options: { displayNameTargetId?: string | null; existingUserIds: string[] }) {
  db.$queryRaw.mockImplementation(async (strings: TemplateStringsArray, ...values: unknown[]) => {
    const sqlText = strings.join(' ');

    if (sqlText.includes('LOWER(display_name)')) {
      return options.displayNameTargetId ? [{ id: options.displayNameTargetId }] : [];
    }

    const id = String(values[0]);
    return options.existingUserIds.includes(id) ? [{ id }] : [];
  });
}

function requestRecord(overrides: Partial<FriendRequestRecord> = {}): FriendRequestRecord {
  return {
    id: 'req-1',
    senderId: 'sender-1',
    receiverId: 'receiver-1',
    status: 'PENDING',
    createdAt: new Date('2026-12-20T10:00:00.000Z'),
    updatedAt: new Date('2026-12-20T10:00:00.000Z'),
    respondedAt: null,
    sender: { id: 'sender-1', displayName: 'SenderName' },
    receiver: { id: 'receiver-1', displayName: 'ReceiverName' },
    ...overrides,
  };
}

function friendshipPair(overrides: Partial<FriendshipPairRecord> = {}): FriendshipPairRecord {
  return {
    id: 'fs-1',
    userLowId: 'user-a',
    userHighId: 'user-b',
    createdAt: new Date('2026-12-21T11:00:00.000Z'),
    lowUser: { id: 'user-a', displayName: 'UserA' },
    highUser: { id: 'user-b', displayName: 'UserB' },
    ...overrides,
  };
}

function friendshipRow(overrides: Partial<FriendshipWithUsersRecord> = {}): FriendshipWithUsersRecord {
  return {
    id: 'fs-1',
    userLowId: 'user-a',
    userHighId: 'user-b',
    createdAt: new Date('2026-12-21T11:00:00.000Z'),
    lowUser: { id: 'user-a', displayName: 'UserA', presenceMode: 'AUTO' },
    highUser: { id: 'user-b', displayName: 'UserB', presenceMode: 'AUTO' },
    ...overrides,
  };
}

describe('lockUserPairInOrder', () => {
  it('locks distinct users in ascending order and handles equal ids once', async () => {
    const db = createMockDb();
    db.$queryRaw.mockResolvedValue([{ id: 'x' }]);

    await lockUserPairInOrder(db as unknown as Parameters<typeof lockUserPairInOrder>[0], 'z-user', 'a-user');
    expect(db.$queryRaw).toHaveBeenCalledTimes(2);
    expect(db.$queryRaw.mock.calls[0]?.[1]).toBe('a-user');
    expect(db.$queryRaw.mock.calls[1]?.[1]).toBe('z-user');

    db.$queryRaw.mockClear();
    const locked = await lockUserPairInOrder(
      db as unknown as Parameters<typeof lockUserPairInOrder>[0],
      'same',
      'same',
    );
    expect(db.$queryRaw).toHaveBeenCalledTimes(1);
    expect(locked.size).toBe(1);
  });
});

describe('sendFriendRequest', () => {
  let db: MockDb;

  beforeEach(() => {
    db = createMockDb();
  });

  it('rejects blank displayName before touching database', async () => {
    await expect(sendFriendRequest('me', '   ', asClient(db))).rejects.toMatchObject({
      statusCode: 400,
      code: ERROR_CODES.VALIDATION_ERROR,
    });
    expect(db.$queryRaw).not.toHaveBeenCalled();
  });

  it('throws 404 USER_NOT_FOUND when no user matches displayName case-insensitively', async () => {
    mockUserQueries(db, { displayNameTargetId: null, existingUserIds: [] });

    await expect(sendFriendRequest('me', 'Nobody', asClient(db))).rejects.toMatchObject({
      statusCode: 404,
      code: ERROR_CODES.USER_NOT_FOUND,
    });
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it('throws 409 FRIEND_SELF_REQUEST when target resolves to current user', async () => {
    mockUserQueries(db, { displayNameTargetId: 'me', existingUserIds: ['me'] });

    await expect(sendFriendRequest('me', '  MYSELF  ', asClient(db))).rejects.toMatchObject({
      statusCode: 409,
      code: ERROR_CODES.FRIEND_SELF_REQUEST,
    });
  });

  it('creates a new PENDING request and returns created=true outcome', async () => {
    mockUserQueries(db, { displayNameTargetId: 'target-1', existingUserIds: ['me', 'target-1'] });
    const createdRow = requestRecord({
      id: 'req-new',
      senderId: 'me',
      receiverId: 'target-1',
      sender: { id: 'me', displayName: 'MeName' },
      receiver: { id: 'target-1', displayName: 'TargetName' },
    });
    db.friendRequest.create.mockResolvedValue(createdRow);

    const outcome = await sendFriendRequest('me', 'TargetName', asClient(db));

    expect(outcome.created).toBe(true);
    expect(outcome.autoAccepted).toBe(false);
    expect(outcome.request).toEqual({
      id: 'req-new',
      sender: { userId: 'me', displayName: 'MeName' },
      receiver: { userId: 'target-1', displayName: 'TargetName' },
      status: 'PENDING',
      createdAt: '2026-12-20T10:00:00.000Z',
      updatedAt: '2026-12-20T10:00:00.000Z',
      respondedAt: null,
    });
    expect(db.friendRequest.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: { senderId: 'me', receiverId: 'target-1', status: 'PENDING' } }),
    );
  });

  it('handles already-friends conflict inside transaction', async () => {
    mockUserQueries(db, { displayNameTargetId: 'target-1', existingUserIds: ['me', 'target-1'] });
    db.friendship.findUnique.mockResolvedValue({ id: 'fs-exists' });

    await expect(sendFriendRequest('me', 'Target', asClient(db))).rejects.toMatchObject({
      statusCode: 409,
      code: ERROR_CODES.ALREADY_FRIENDS,
    });
    expect(db.friendRequest.create).not.toHaveBeenCalled();
  });

  it('returns existing own PENDING request without creating duplicate (200 path)', async () => {
    mockUserQueries(db, { displayNameTargetId: 'target-1', existingUserIds: ['me', 'target-1'] });
    const existingPending = requestRecord({ senderId: 'me', receiverId: 'target-1' });
    db.friendRequest.findFirst.mockResolvedValue(existingPending);

    const outcome = await sendFriendRequest('me', 'Target', asClient(db));

    expect(outcome.created).toBe(false);
    expect(outcome.autoAccepted).toBe(false);
    expect(outcome.request.id).toBe('req-1');
    expect(db.friendRequest.create).not.toHaveBeenCalled();
    expect(db.friendRequest.updateMany).not.toHaveBeenCalled();
  });

  it('auto-accepts incoming PENDING request on cross request and creates friendship', async () => {
    mockUserQueries(db, { displayNameTargetId: 'a-sender', existingUserIds: ['a-sender', 'me-receiver'] });
    const incomingPending = requestRecord({ senderId: 'a-sender', receiverId: 'me-receiver' });
    db.friendRequest.findFirst.mockResolvedValue(incomingPending);
    db.friendRequest.updateMany.mockResolvedValue({ count: 1 });
    db.friendship.upsert.mockResolvedValue({ id: 'fs-new' });

    const outcome = await sendFriendRequest('me-receiver', 'SenderName', asClient(db));

    expect(outcome.created).toBe(false);
    expect(outcome.autoAccepted).toBe(true);
    expect(outcome.request.status).toBe('ACCEPTED');
    expect(outcome.request.respondedAt).not.toBeNull();
    expect(db.friendship.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        create: { userLowId: 'a-sender', userHighId: 'me-receiver' },
      }),
    );
  });

  it('handles lost CAS race on cross request with concurrent decline', async () => {
    mockUserQueries(db, { displayNameTargetId: 'a-sender', existingUserIds: ['a-sender', 'me-receiver'] });
    db.friendRequest.findFirst.mockResolvedValue(requestRecord({ senderId: 'a-sender', receiverId: 'me-receiver' }));
    db.friendRequest.updateMany.mockResolvedValue({ count: 0 });
    db.friendRequest.findUnique.mockResolvedValueOnce(
      requestRecord({ senderId: 'a-sender', receiverId: 'me-receiver', status: 'DECLINED' }),
    );

    await expect(sendFriendRequest('me-receiver', 'SenderName', asClient(db))).rejects.toMatchObject({
      statusCode: 409,
      code: ERROR_CODES.FRIEND_REQUEST_PROCESSED,
    });
    expect(db.friendship.upsert).not.toHaveBeenCalled();
  });

  it('handles lost CAS race when current row disappeared', async () => {
    mockUserQueries(db, { displayNameTargetId: 'a-sender', existingUserIds: ['a-sender', 'me-receiver'] });
    db.friendRequest.findFirst.mockResolvedValue(requestRecord({ senderId: 'a-sender', receiverId: 'me-receiver' }));
    db.friendRequest.updateMany.mockResolvedValue({ count: 0 });
    db.friendRequest.findUnique.mockResolvedValue(null);

    await expect(sendFriendRequest('me-receiver', 'SenderName', asClient(db))).rejects.toMatchObject({
      statusCode: 409,
      code: ERROR_CODES.FRIEND_REQUEST_PROCESSED,
    });
  });

  it('handles lost CAS race when concurrent accept created friendship and also when friendship was removed', async () => {
    mockUserQueries(db, { displayNameTargetId: 'a-sender', existingUserIds: ['a-sender', 'me-receiver'] });
    db.friendRequest.findFirst.mockResolvedValue(requestRecord({ senderId: 'a-sender', receiverId: 'me-receiver' }));
    db.friendRequest.updateMany.mockResolvedValue({ count: 0 });
    const acceptedRow = requestRecord({
      senderId: 'a-sender',
      receiverId: 'me-receiver',
      status: 'ACCEPTED',
      respondedAt: new Date('2026-12-21T12:00:00.000Z'),
    });
    db.friendRequest.findUnique.mockResolvedValue(acceptedRow);

    db.friendship.findUnique.mockReset().mockResolvedValueOnce(null).mockResolvedValueOnce(null);
    await expect(sendFriendRequest('me-receiver', 'SenderName', asClient(db))).rejects.toMatchObject({
      statusCode: 409,
      code: ERROR_CODES.FRIEND_REQUEST_PROCESSED,
    });

    db.friendship.findUnique.mockReset().mockResolvedValueOnce(null).mockResolvedValueOnce({ id: 'fs-concurrent' });
    const outcome = await sendFriendRequest('me-receiver', 'SenderName', asClient(db));
    expect(outcome.autoAccepted).toBe(true);
    expect(outcome.created).toBe(false);
    expect(outcome.request.status).toBe('ACCEPTED');
    expect(outcome.request.respondedAt).toBe('2026-12-21T12:00:00.000Z');
  });

  it('checks target and sender existence after acquiring locks', async () => {
    mockUserQueries(db, { displayNameTargetId: 'target-1', existingUserIds: ['me'] });
    await expect(sendFriendRequest('me', 'Target', asClient(db))).rejects.toMatchObject({
      statusCode: 404,
      code: ERROR_CODES.USER_NOT_FOUND,
    });

    mockUserQueries(db, { displayNameTargetId: 'target-1', existingUserIds: ['target-1'] });
    await expect(sendFriendRequest('me', 'Target', asClient(db))).rejects.toMatchObject({
      statusCode: 401,
      code: ERROR_CODES.UNAUTHORIZED,
    });
  });
});

describe('acceptFriendRequest', () => {
  let db: MockDb;

  beforeEach(() => {
    db = createMockDb();
  });

  it('returns 404 NOT_FOUND when request is missing or requester is not receiver', async () => {
    await expect(acceptFriendRequest('stranger', 'req-1', asClient(db))).rejects.toMatchObject({
      statusCode: 404,
      code: ERROR_CODES.NOT_FOUND,
    });
    expect(db.friendRequest.updateMany).not.toHaveBeenCalled();
  });

  it('accepts PENDING request transactionally with normalized friendship pair', async () => {
    db.friendRequest.findFirst.mockResolvedValue({ id: 'req-9', status: 'PENDING', senderId: 'z-sender' });
    db.friendRequest.updateMany.mockResolvedValue({ count: 1 });
    db.friendship.upsert.mockResolvedValue(
      friendshipPair({
        userLowId: 'receiver-me',
        lowUser: { id: 'receiver-me', displayName: 'Me' },
        highUser: { id: 'z-sender', displayName: 'Sender' },
      }),
    );

    const result = await acceptFriendRequest('receiver-me', 'req-9', asClient(db));

    expect(result).toEqual({
      friendship: {
        id: 'fs-1',
        userId: 'z-sender',
        displayName: 'Sender',
        createdAt: '2026-12-21T11:00:00.000Z',
      },
    });
    expect(db.friendRequest.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 'req-9', receiverId: 'receiver-me', status: 'PENDING' } }),
    );
  });

  it('repeated accept on ACCEPTED request returns existing friendship without changing respondedAt', async () => {
    db.friendRequest.findFirst
      .mockResolvedValueOnce({ id: 'req-9', status: 'ACCEPTED', senderId: 'sender-1' })
      .mockResolvedValueOnce({ id: 'req-9', status: 'ACCEPTED', senderId: 'sender-1' });
    db.friendship.findUnique.mockResolvedValue(
      friendshipPair({
        userLowId: 'receiver-1',
        userHighId: 'user-b',
        lowUser: { id: 'receiver-1', displayName: 'ReceiverName' },
        highUser: { id: 'user-b', displayName: 'UserB' },
      }),
    );

    const result = await acceptFriendRequest('receiver-1', 'req-9', asClient(db));

    expect(result.friendship).toEqual({
      id: 'fs-1',
      userId: 'user-b',
      displayName: 'UserB',
      createdAt: '2026-12-21T11:00:00.000Z',
    });
    expect(db.friendRequest.updateMany).not.toHaveBeenCalled();
    expect(db.friendship.upsert).not.toHaveBeenCalled();
  });

  it('throws 409 FRIEND_REQUEST_PROCESSED for declined/cancelled or when friendship was deleted', async () => {
    db.friendRequest.findFirst.mockResolvedValue({ id: 'req-9', status: 'DECLINED', senderId: 'sender-1' });
    await expect(acceptFriendRequest('receiver-1', 'req-9', asClient(db))).rejects.toMatchObject({
      statusCode: 409,
      code: ERROR_CODES.FRIEND_REQUEST_PROCESSED,
    });
    expect(db.friendRequest.updateMany).not.toHaveBeenCalled();

    db.friendRequest.findFirst
      .mockReset()
      .mockResolvedValueOnce({ id: 'req-9', status: 'ACCEPTED', senderId: 'sender-1' })
      .mockResolvedValueOnce({ id: 'req-9', status: 'ACCEPTED', senderId: 'sender-1' });
    db.friendship.findUnique.mockResolvedValue(null);
    await expect(acceptFriendRequest('receiver-1', 'req-9', asClient(db))).rejects.toMatchObject({
      statusCode: 409,
      code: ERROR_CODES.FRIEND_REQUEST_PROCESSED,
    });
  });

  it('handles lost CAS race outcomes (deleted row, declined status, accepted friendship)', async () => {
    db.friendRequest.findFirst
      .mockReset()
      .mockResolvedValueOnce({ id: 'req-9', status: 'PENDING', senderId: 'user-a' });
    db.friendRequest.updateMany.mockResolvedValue({ count: 0 });

    db.friendRequest.findFirst.mockResolvedValueOnce(null);
    await expect(acceptFriendRequest('user-b', 'req-9', asClient(db))).rejects.toMatchObject({ statusCode: 404 });

    db.friendRequest.findFirst.mockReset().mockResolvedValue({ id: 'req-9', status: 'PENDING', senderId: 'user-a' });
    db.friendRequest.updateMany.mockResolvedValue({ count: 0 });
    db.friendRequest.findFirst
      .mockReset()
      .mockResolvedValueOnce({ id: 'req-9', status: 'PENDING', senderId: 'user-a' })
      .mockResolvedValueOnce({ id: 'req-9', status: 'ACCEPTED', senderId: 'user-a' });
    db.friendship.findUnique.mockResolvedValue(
      friendshipPair({
        lowUser: { id: 'user-a', displayName: 'UserA' },
        highUser: { id: 'user-b', displayName: 'UserB' },
      }),
    );

    const replay = await acceptFriendRequest('user-b', 'req-9', asClient(db));
    expect(replay.friendship.userId).toBe('user-a');
    expect(replay.friendship.displayName).toBe('UserA');
  });
});

describe('declineFriendRequest', () => {
  let db: MockDb;

  beforeEach(() => {
    db = createMockDb();
  });

  it('returns 404 NOT_FOUND for non-receiver or missing request', async () => {
    await expect(declineFriendRequest('sender-1', 'req-1', asClient(db))).rejects.toMatchObject({
      statusCode: 404,
      code: ERROR_CODES.NOT_FOUND,
    });
  });

  it('transitions PENDING to DECLINED and returns updated request view', async () => {
    db.friendRequest.findFirst.mockResolvedValue({ id: 'req-1', status: 'PENDING' });
    db.friendRequest.updateMany.mockResolvedValue({ count: 1 });
    db.friendRequest.findUniqueOrThrow.mockResolvedValue(
      requestRecord({ status: 'DECLINED', respondedAt: new Date('2026-12-22T10:00:00.000Z') }),
    );

    const result = await declineFriendRequest('receiver-1', 'req-1', asClient(db));

    expect(result.request.status).toBe('DECLINED');
    expect(result.request.respondedAt).toBe('2026-12-22T10:00:00.000Z');
  });

  it('repeated decline on DECLINED returns current state without touching respondedAt', async () => {
    db.friendRequest.findFirst
      .mockReset()
      .mockResolvedValueOnce({ id: 'req-1', status: 'DECLINED' })
      .mockResolvedValueOnce(requestRecord({ status: 'DECLINED', respondedAt: new Date('2026-12-20T11:00:00.000Z') }));

    const result = await declineFriendRequest('receiver-1', 'req-1', asClient(db));

    expect(result.request.status).toBe('DECLINED');
    expect(result.request.respondedAt).toBe('2026-12-20T11:00:00.000Z');
    expect(db.friendRequest.updateMany).not.toHaveBeenCalled();
  });

  it('rejects declining already ACCEPTED/CANCELLED request with 409 FRIEND_REQUEST_PROCESSED', async () => {
    db.friendRequest.findFirst
      .mockReset()
      .mockResolvedValueOnce({ id: 'req-1', status: 'ACCEPTED' })
      .mockResolvedValueOnce(requestRecord({ status: 'ACCEPTED' }));

    await expect(declineFriendRequest('receiver-1', 'req-1', asClient(db))).rejects.toMatchObject({
      statusCode: 409,
      code: ERROR_CODES.FRIEND_REQUEST_PROCESSED,
    });
  });

  it('handles lost CAS race outcomes (missing row, concurrent decline, concurrent accept)', async () => {
    db.friendRequest.findFirst
      .mockReset()
      .mockResolvedValueOnce({ id: 'req-1', status: 'PENDING' })
      .mockResolvedValueOnce(null);
    db.friendRequest.updateMany.mockResolvedValue({ count: 0 });
    await expect(declineFriendRequest('receiver-1', 'req-1', asClient(db))).rejects.toMatchObject({ statusCode: 404 });

    db.friendRequest.findFirst
      .mockReset()
      .mockResolvedValueOnce({ id: 'req-1', status: 'PENDING' })
      .mockResolvedValueOnce(requestRecord({ status: 'DECLINED', respondedAt: new Date('2026-12-20T12:00:00.000Z') }));
    const result = await declineFriendRequest('receiver-1', 'req-1', asClient(db));
    expect(result.request.status).toBe('DECLINED');
    expect(result.request.respondedAt).toBe('2026-12-20T12:00:00.000Z');

    db.friendRequest.findFirst
      .mockReset()
      .mockResolvedValueOnce({ id: 'req-1', status: 'PENDING' })
      .mockResolvedValueOnce(requestRecord({ status: 'ACCEPTED' }));
    await expect(declineFriendRequest('receiver-1', 'req-1', asClient(db))).rejects.toMatchObject({ statusCode: 409 });
  });
});

describe('removeFriend, setPresenceMode and getFriendsOverview', () => {
  let db: MockDb;

  beforeEach(() => {
    db = createMockDb();
  });

  it('removeFriend deletes normalized pair and is idempotent for missing or self userId', async () => {
    await removeFriend('same-user', 'same-user', asClient(db));
    expect(db.$transaction).not.toHaveBeenCalled();

    await removeFriend('z-user', 'a-user', asClient(db));
    expect(db.friendship.deleteMany).toHaveBeenCalledWith({
      where: { userLowId: 'a-user', userHighId: 'z-user' },
    });

    await removeFriend('a-user', 'b-user', asClient(db));
    expect(db.friendship.deleteMany).toHaveBeenLastCalledWith({
      where: { userLowId: 'a-user', userHighId: 'b-user' },
    });
  });

  it('setPresenceMode calls onModeChanged only after successful persistence', async () => {
    const onModeChanged = vi.fn();
    db.user.update.mockResolvedValueOnce({ presenceMode: 'INVISIBLE' });
    await expect(setPresenceMode('me', 'INVISIBLE', asClient(db), onModeChanged)).resolves.toEqual({
      mode: 'INVISIBLE',
    });
    expect(onModeChanged).toHaveBeenCalledTimes(1);
    expect(onModeChanged).toHaveBeenCalledWith('me', 'INVISIBLE');

    onModeChanged.mockClear();
    db.user.update.mockRejectedValueOnce(Object.assign(new Error('not found'), { code: 'P2025' }));
    await expect(setPresenceMode('me', 'AUTO', asClient(db), onModeChanged)).rejects.toMatchObject({ statusCode: 404 });
    expect(onModeChanged).not.toHaveBeenCalled();
  });

  it('setPresenceMode updates user and handles missing user P2025 or other errors', async () => {
    db.user.update.mockResolvedValueOnce({ presenceMode: 'INVISIBLE' });
    await expect(setPresenceMode('me', 'INVISIBLE', asClient(db))).resolves.toEqual({ mode: 'INVISIBLE' });
    expect(db.user.update).toHaveBeenCalledWith({
      where: { id: 'me' },
      data: { presenceMode: 'INVISIBLE' },
      select: { presenceMode: true },
    });

    db.user.update.mockRejectedValueOnce(Object.assign(new Error('not found'), { code: 'P2025' }));
    await expect(setPresenceMode('missing', 'AUTO', asClient(db))).rejects.toMatchObject({
      statusCode: 404,
      code: ERROR_CODES.USER_NOT_FOUND,
    });

    const failure = new Error('db down');
    db.user.update.mockRejectedValueOnce(failure);
    await expect(setPresenceMode('me', 'AUTO', asClient(db))).rejects.toBe(failure);
  });

  it('getFriendsOverview returns online for connected non-invisible friends and splits pending requests', async () => {
    db.friendship.findMany.mockResolvedValue([
      friendshipRow({
        id: 'f1',
        userLowId: 'me',
        userHighId: 'u-bob',
        lowUser: { id: 'me', displayName: 'Me', presenceMode: 'AUTO' },
        highUser: { id: 'u-bob', displayName: 'bob', presenceMode: 'AUTO' },
      }),
      friendshipRow({
        id: 'f2',
        userLowId: 'u-alice',
        userHighId: 'me',
        lowUser: { id: 'u-alice', displayName: 'Alice', presenceMode: 'INVISIBLE' },
        highUser: { id: 'me', displayName: 'Me', presenceMode: 'AUTO' },
      }),
      friendshipRow({
        id: 'f3',
        userLowId: 'me',
        userHighId: 'u-off',
        lowUser: { id: 'me', displayName: 'Me', presenceMode: 'AUTO' },
        highUser: { id: 'u-off', displayName: 'Carl', presenceMode: 'AUTO' },
      }),
      friendshipRow({ id: 'f4', userLowId: 'x1', userHighId: 'x2' }),
      friendshipRow({
        id: 'f5',
        userLowId: 'me',
        userHighId: 'u-alex-a',
        lowUser: { id: 'me', displayName: 'Me', presenceMode: 'AUTO' },
        highUser: { id: 'u-alex-a', displayName: 'ALEX', presenceMode: 'AUTO' },
      }),
      friendshipRow({
        id: 'f6',
        userLowId: 'me',
        userHighId: 'u-alex-b',
        lowUser: { id: 'me', displayName: 'Me', presenceMode: 'AUTO' },
        highUser: { id: 'u-alex-b', displayName: 'alex', presenceMode: 'AUTO' },
      }),
    ]);
    const older = new Date('2026-12-10T10:00:00.000Z');
    const newer = new Date('2026-12-11T10:00:00.000Z');
    db.friendRequest.findMany.mockResolvedValue([
      requestRecord({ id: 'in-1', receiverId: 'me', senderId: 'other-1', createdAt: newer }),
      requestRecord({ id: 'out-1', senderId: 'me', receiverId: 'other-2', createdAt: older }),
    ]);

    const connected = new Set(['u-bob', 'u-alice']);
    const overview = await getFriendsOverview('me', asClient(db), (id) => connected.has(id));

    expect(overview.friends).toEqual([
      { userId: 'u-alex-a', displayName: 'ALEX', online: false },
      { userId: 'u-alex-b', displayName: 'alex', online: false },
      { userId: 'u-alice', displayName: 'Alice', online: false },
      { userId: 'u-bob', displayName: 'bob', online: true },
      { userId: 'u-off', displayName: 'Carl', online: false },
    ]);
    expect(overview.incoming.map((r) => r.id)).toEqual(['in-1']);
    expect(overview.outgoing.map((r) => r.id)).toEqual(['out-1']);
    expect(overview.incoming[0]?.sender.displayName).toBe('SenderName');
    expect(JSON.stringify(overview)).not.toContain('presenceMode');
    expect(JSON.stringify(overview)).not.toContain('email');

    expect(db.friendship.findMany).toHaveBeenCalledTimes(1);
    expect(db.friendRequest.findMany).toHaveBeenCalledTimes(1);
  });

  it('getFriendsOverview uses presenceService by default and covers tie-break branches', async () => {
    defaultPresenceService.connect('u-bob', 'sock-1', 'AUTO');
    db.friendship.findMany.mockResolvedValue([
      friendshipRow({
        userLowId: 'me',
        userHighId: 'u-bob',
        lowUser: { id: 'me', displayName: 'Me', presenceMode: 'AUTO' },
        highUser: { id: 'u-bob', displayName: 'Bob', presenceMode: 'AUTO' },
      }),
    ]);

    const overview = await getFriendsOverview('me', asClient(db));
    expect(overview.friends).toEqual([{ userId: 'u-bob', displayName: 'Bob', online: true }]);
    defaultPresenceService.stop();

    // Cover exact equality and userId comparison in tie-break sort.
    db.friendship.findMany.mockResolvedValue([
      friendshipRow({
        id: '1',
        userLowId: 'me',
        userHighId: 'b-id',
        highUser: { id: 'b-id', displayName: 'Same', presenceMode: 'AUTO' },
      }),
      friendshipRow({
        id: '2',
        userLowId: 'me',
        userHighId: 'a-id',
        highUser: { id: 'a-id', displayName: 'same', presenceMode: 'AUTO' },
      }),
      friendshipRow({
        id: '3',
        userLowId: 'me',
        userHighId: 'a-id',
        highUser: { id: 'a-id', displayName: 'SAME', presenceMode: 'AUTO' },
      }),
    ]);
    const sorted = await getFriendsOverview('me', asClient(db), () => false);
    expect(sorted.friends.map((f) => f.userId)).toEqual(['a-id', 'a-id', 'b-id']);
    expect(toFriendView(friendshipRow(), 'stranger', () => true)).toBeNull();
  });
});
