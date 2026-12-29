import express from 'express';
import jwt from 'jsonwebtoken';
import { createServer, type Server as HttpServer } from 'node:http';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { apiNotFoundMiddleware, errorHandler } from '../../middleware/errors/index.js';
import { noStoreMiddleware } from '../../middleware/http/index.js';
import { prisma } from '../../prisma.js';
import { isEmailVerified } from '../../services/user/user.service.js';
import { friendRoutes } from './friends.routes.js';

const SECRET = 'friends-http-secret-at-least-32-characters';

vi.mock('../../config/env.js', () => ({
  env: {
    NODE_ENV: 'test',
    API_VERSION: 'v1',
    JWT_ACCESS_SECRET: 'friends-http-secret-at-least-32-characters',
    AUTH_BYPASS: false,
    LOG_LEVEL: 'error',
  },
}));

vi.mock('../../prisma.js', () => ({
  prisma: {
    $queryRaw: vi.fn(),
    $transaction: vi.fn(),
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
  },
}));

vi.mock('../../services/user/user.service.js', () => ({
  EMAIL_VERIFICATION_REQUIRED_MESSAGE: 'Email verification is required for online play and statistics',
  isEmailVerified: vi.fn(),
}));

interface MockPrisma {
  $queryRaw: ReturnType<typeof vi.fn>;
  $transaction: ReturnType<typeof vi.fn>;
  friendRequest: Record<string, ReturnType<typeof vi.fn>>;
  friendship: Record<string, ReturnType<typeof vi.fn>>;
  battleInvite: Record<string, ReturnType<typeof vi.fn>>;
  user: Record<string, ReturnType<typeof vi.fn>>;
}

const db = prisma as unknown as MockPrisma;

let server: HttpServer;
let baseUrl: string;

function token(userId: string): string {
  return jwt.sign({ userId }, SECRET);
}

async function call(method: string, path: string, userId?: string, body?: unknown, rawToken?: string) {
  const headers: Record<string, string> = {};
  if (userId) headers.Authorization = `Bearer ${token(userId)}`;
  if (rawToken) headers.Authorization = `Bearer ${rawToken}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const text = await response.text();

  return {
    status: response.status,
    cacheControl: response.headers.get('cache-control'),
    text,
    body: text ? JSON.parse(text) : null,
  };
}

function requestRow(overrides: Record<string, unknown> = {}) {
  return {
    id: 'req-1',
    senderId: 'sender-user',
    receiverId: 'receiver-user',
    status: 'PENDING',
    createdAt: new Date('2026-12-20T10:00:00.000Z'),
    updatedAt: new Date('2026-12-20T10:00:00.000Z'),
    respondedAt: null,
    sender: { id: 'sender-user', displayName: 'Sender' },
    receiver: { id: 'receiver-user', displayName: 'Receiver' },
    ...overrides,
  };
}

beforeAll(async () => {
  db.$transaction.mockImplementation(async (cb: (tx: unknown) => unknown) => cb(db));

  const app = express();
  app.use(express.json());
  app.use('/api', noStoreMiddleware);
  app.use('/api/v1/friends', friendRoutes);
  app.use('/api', apiNotFoundMiddleware);
  app.use(errorHandler);

  server = createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address() as { port: number };
  baseUrl = `http://127.0.0.1:${address.port}`;
});

afterAll(async () => {
  await new Promise<void>((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
});

describe('friends HTTP endpoints (real JWT, middlewares, Zod and services)', () => {
  beforeEach(() => {
    vi.mocked(isEmailVerified).mockReset().mockResolvedValue(true);
    db.$queryRaw.mockReset().mockResolvedValue([]);
    db.friendRequest.findFirst.mockReset().mockResolvedValue(null);
    db.friendRequest.findUnique.mockReset().mockResolvedValue(null);
    db.friendRequest.findUniqueOrThrow.mockReset().mockResolvedValue(null);
    db.friendRequest.findMany.mockReset().mockResolvedValue([]);
    db.friendRequest.create.mockReset();
    db.friendRequest.updateMany.mockReset().mockResolvedValue({ count: 0 });
    db.friendship.findUnique.mockReset().mockResolvedValue(null);
    db.friendship.findMany.mockReset().mockResolvedValue([]);
    db.friendship.upsert.mockReset();
    db.friendship.deleteMany.mockReset().mockResolvedValue({ count: 0 });
    db.battleInvite.findMany.mockReset().mockResolvedValue([]);
    db.battleInvite.updateMany.mockReset().mockResolvedValue({ count: 0 });
    db.user.update.mockReset().mockResolvedValue({ presenceMode: 'AUTO' });
  });

  it('returns 401 UNAUTHORIZED with no-store on all six endpoints without/invalid token', async () => {
    const requests: Array<[string, string, unknown]> = [
      ['GET', '/api/v1/friends', undefined],
      ['POST', '/api/v1/friends/requests', { displayName: 'Bob' }],
      ['POST', '/api/v1/friends/requests/req-1/accept', undefined],
      ['POST', '/api/v1/friends/requests/req-1/decline', undefined],
      ['DELETE', '/api/v1/friends/some-user', undefined],
      ['PATCH', '/api/v1/friends/presence-mode', { mode: 'AUTO' }],
    ];

    for (const [method, path, body] of requests) {
      const missing = await call(method, path, undefined, body);
      expect(missing.status).toBe(401);
      expect(missing.cacheControl).toBe('no-store');
      expect(missing.body).toMatchObject({ success: false, status: 401, code: 'UNAUTHORIZED' });

      const invalid = await call(method, path, undefined, body, 'bad-jwt-token');
      expect(invalid.status).toBe(401);
      expect(invalid.cacheControl).toBe('no-store');
    }

    expect(db.friendRequest.findMany).not.toHaveBeenCalled();
  });

  it('returns 403 EMAIL_NOT_VERIFIED with no-store on all six endpoints and does not run business logic', async () => {
    vi.mocked(isEmailVerified).mockResolvedValue(false);

    const requests: Array<[string, string, unknown]> = [
      ['GET', '/api/v1/friends', undefined],
      ['POST', '/api/v1/friends/requests', { displayName: 'Bob' }],
      ['POST', '/api/v1/friends/requests/req-1/accept', undefined],
      ['POST', '/api/v1/friends/requests/req-1/decline', undefined],
      ['DELETE', '/api/v1/friends/some-user', undefined],
      ['PATCH', '/api/v1/friends/presence-mode', { mode: 'INVISIBLE' }],
    ];

    for (const [method, path, body] of requests) {
      const result = await call(method, path, 'unverified-user', body);
      expect(result.status).toBe(403);
      expect(result.cacheControl).toBe('no-store');
      expect(result.body).toMatchObject({ success: false, code: 'EMAIL_NOT_VERIFIED' });
    }

    expect(db.$queryRaw).not.toHaveBeenCalled();
    expect(db.friendRequest.findMany).not.toHaveBeenCalled();
  });

  it('validates create request body strictly and returns 400 VALIDATION_ERROR with no-store', async () => {
    const invalidBodies: unknown[] = [
      {},
      { displayName: '' },
      { displayName: '   ' },
      { displayName: 'x'.repeat(31) },
      { displayName: 42 },
      { displayName: 'Bob', email: 'bob@example.com' },
    ];

    for (const [index, body] of invalidBodies.entries()) {
      const result = await call('POST', '/api/v1/friends/requests', `validation-user-${index}`, body);
      expect(result.status).toBe(400);
      expect(result.cacheControl).toBe('no-store');
      expect(result.body).toMatchObject({ success: false, status: 400, code: 'VALIDATION_ERROR' });
    }

    expect(db.$queryRaw).not.toHaveBeenCalled();
  });

  it('creates request with 201, replays with 200, and maps USER_NOT_FOUND / FRIEND_SELF_REQUEST', async () => {
    const senderId = 'alice-user';
    const targetId = 'bob-user';
    const createdRow = requestRow({
      senderId,
      receiverId: targetId,
      sender: { id: senderId, displayName: 'Alice' },
      receiver: { id: targetId, displayName: 'Bob' },
    });

    db.$queryRaw.mockImplementation(async (strings: TemplateStringsArray, ...values: unknown[]) =>
      strings.join(' ').includes('LOWER(display_name)') ? [{ id: targetId }] : [{ id: values[0] }],
    );
    db.friendRequest.create.mockResolvedValueOnce(createdRow);

    const first = await call('POST', '/api/v1/friends/requests', senderId, { displayName: 'bOb' });
    expect(first.status).toBe(201);
    expect(first.cacheControl).toBe('no-store');
    expect(first.body.success).toBe(true);
    expect(first.body.data.request).toMatchObject({
      id: 'req-1',
      status: 'PENDING',
      sender: { userId: senderId, displayName: 'Alice' },
      receiver: { userId: targetId, displayName: 'Bob' },
    });
    expect(JSON.stringify(first.body)).not.toContain('email');

    db.friendRequest.findFirst.mockResolvedValueOnce(createdRow);
    const repeat = await call('POST', '/api/v1/friends/requests', senderId, { displayName: 'Bob' });
    expect(repeat.status).toBe(200);
    expect(repeat.body.data.request.id).toBe('req-1');

    db.$queryRaw.mockResolvedValueOnce([]);
    const notFound = await call('POST', '/api/v1/friends/requests', senderId, { displayName: 'Missing' });
    expect(notFound.status).toBe(404);
    expect(notFound.cacheControl).toBe('no-store');
    expect(notFound.body).toEqual({
      success: false,
      status: 404,
      code: 'USER_NOT_FOUND',
      message: 'User not found',
    });

    db.$queryRaw.mockResolvedValueOnce([{ id: senderId }]);
    const selfAdd = await call('POST', '/api/v1/friends/requests', senderId, { displayName: 'Alice' });
    expect(selfAdd.status).toBe(409);
    expect(selfAdd.body.code).toBe('FRIEND_SELF_REQUEST');
  });

  it('serves overview, accept/decline statuses, cross-request 200 and 409 conflicts without private fields', async () => {
    db.friendship.findMany.mockResolvedValue([
      {
        id: 'fs-1',
        userLowId: 'viewer-user',
        userHighId: 'friend-user',
        createdAt: new Date('2026-12-20T10:00:00.000Z'),
        lowUser: { id: 'viewer-user', displayName: 'Viewer', presenceMode: 'AUTO' },
        highUser: { id: 'friend-user', displayName: 'Friend', presenceMode: 'INVISIBLE' },
      },
    ]);
    db.friendRequest.findMany.mockResolvedValue([requestRow({ receiverId: 'viewer-user', senderId: 'friend-user' })]);

    const list = await call('GET', '/api/v1/friends', 'viewer-user');
    expect(list.status).toBe(200);
    expect(list.cacheControl).toBe('no-store');
    expect(list.body.data.friends).toEqual([{ userId: 'friend-user', displayName: 'Friend', online: false }]);
    expect(list.body.data.incoming).toHaveLength(1);
    expect(list.body.data.outgoing).toEqual([]);
    expect(JSON.stringify(list.body)).not.toContain('email');

    // Cross-request: sender was receiver of an existing PENDING request -> auto-accepted, HTTP 200.
    const crossRow = requestRow({
      senderId: 'friend-user',
      receiverId: 'viewer-user',
      sender: { id: 'friend-user', displayName: 'Friend' },
      receiver: { id: 'viewer-user', displayName: 'Viewer' },
    });
    db.$queryRaw.mockImplementation(async (strings: TemplateStringsArray, ...values: unknown[]) =>
      strings.join(' ').includes('LOWER(display_name)') ? [{ id: 'friend-user' }] : [{ id: values[0] }],
    );
    db.friendRequest.findFirst.mockResolvedValueOnce(crossRow);
    db.friendRequest.updateMany.mockResolvedValueOnce({ count: 1 });
    db.friendship.upsert.mockResolvedValueOnce({ id: 'fs-2' });

    const cross = await call('POST', '/api/v1/friends/requests', 'viewer-user', { displayName: 'Friend' });
    expect(cross.status).toBe(200);
    expect(cross.body.data.request.status).toBe('ACCEPTED');

    // Accept own PENDING -> 200 { friendship }.
    db.friendRequest.findFirst.mockResolvedValueOnce({ id: 'req-2', status: 'PENDING', senderId: 'friend-user' });
    db.friendRequest.updateMany.mockResolvedValueOnce({ count: 1 });
    db.friendship.upsert.mockResolvedValueOnce({
      id: 'fs-3',
      userLowId: 'friend-user',
      userHighId: 'viewer-user',
      createdAt: new Date('2026-12-22T09:00:00.000Z'),
      lowUser: { id: 'friend-user', displayName: 'Friend' },
      highUser: { id: 'viewer-user', displayName: 'Viewer' },
    });
    const accepted = await call('POST', '/api/v1/friends/requests/req-2/accept', 'viewer-user');
    expect(accepted.status).toBe(200);
    expect(accepted.body.data.friendship).toEqual({
      id: 'fs-3',
      userId: 'friend-user',
      displayName: 'Friend',
      createdAt: '2026-12-22T09:00:00.000Z',
    });

    // Foreign/nonexistent request -> identical 404 NOT_FOUND body.
    const foreignAccept = await call('POST', '/api/v1/friends/requests/foreign/accept', 'viewer-user');
    const missingAccept = await call('POST', '/api/v1/friends/requests/missing/accept', 'viewer-user');
    expect(foreignAccept.status).toBe(404);
    expect(foreignAccept.body).toEqual(missingAccept.body);
    expect(foreignAccept.body.code).toBe('NOT_FOUND');

    // Decline pending -> 200 DECLINED, repeat -> 200, accept after decline -> 409 FRIEND_REQUEST_PROCESSED.
    db.friendRequest.findFirst.mockResolvedValueOnce({ id: 'req-3', status: 'PENDING' });
    db.friendRequest.updateMany.mockResolvedValueOnce({ count: 1 });
    db.friendRequest.findUniqueOrThrow.mockResolvedValueOnce(
      requestRow({ id: 'req-3', status: 'DECLINED', respondedAt: new Date('2026-12-23T10:00:00.000Z') }),
    );
    const declined = await call('POST', '/api/v1/friends/requests/req-3/decline', 'viewer-user');
    expect(declined.status).toBe(200);
    expect(declined.body.data.request.status).toBe('DECLINED');

    db.friendRequest.findFirst
      .mockReset()
      .mockResolvedValue({ id: 'req-3', status: 'DECLINED', senderId: 'friend-user' });
    const acceptAfterDecline = await call('POST', '/api/v1/friends/requests/req-3/accept', 'viewer-user');
    expect(acceptAfterDecline.status).toBe(409);
    expect(acceptAfterDecline.body.code).toBe('FRIEND_REQUEST_PROCESSED');
    expect(acceptAfterDecline.cacheControl).toBe('no-store');
  });

  it('DELETE friend returns 204 empty body with no-store, idempotent on repeat and self', async () => {
    const first = await call('DELETE', '/api/v1/friends/friend-to-remove', 'remover-user');
    const second = await call('DELETE', '/api/v1/friends/friend-to-remove', 'remover-user');
    const self = await call('DELETE', '/api/v1/friends/remover-user', 'remover-user');

    for (const result of [first, second, self]) {
      expect(result.status).toBe(204);
      expect(result.cacheControl).toBe('no-store');
      expect(result.text).toBe('');
    }
    expect(db.friendship.deleteMany).toHaveBeenCalledTimes(2);
  });

  it('PATCH presence-mode validates payload and updates user mode', async () => {
    db.user.update.mockResolvedValueOnce({ presenceMode: 'INVISIBLE' });
    const ok = await call('PATCH', '/api/v1/friends/presence-mode', 'mode-user', { mode: 'INVISIBLE' });
    expect(ok.status).toBe(200);
    expect(ok.cacheControl).toBe('no-store');
    expect(ok.body).toEqual({ success: true, data: { mode: 'INVISIBLE' } });

    for (const [index, bad] of [{ mode: 'OFFLINE' }, {}, { mode: 'AUTO', extra: true }].entries()) {
      const badResult = await call('PATCH', '/api/v1/friends/presence-mode', `mode-bad-user-${index}`, bad);
      expect(badResult.status).toBe(400);
      expect(badResult.body.code).toBe('VALIDATION_ERROR');
      expect(badResult.cacheControl).toBe('no-store');
    }
  });

  it('enforces per-user rate limit on POST /friends/requests with 429 RATE_LIMITED and no-store', async () => {
    const limitedUserId = 'rate-limited-user';
    db.$queryRaw.mockImplementation(async (strings: TemplateStringsArray, ...values: unknown[]) =>
      strings.join(' ').includes('LOWER(display_name)') ? [{ id: 'some-target' }] : [{ id: values[0] }],
    );
    db.friendRequest.findFirst.mockImplementation(async (args?: { where?: unknown }) =>
      JSON.stringify(args?.where ?? {}).includes(limitedUserId)
        ? requestRow({ senderId: limitedUserId, receiverId: 'some-target' })
        : null,
    );
    db.friendRequest.create.mockImplementation(async (args: { data: { senderId: string; receiverId: string } }) =>
      requestRow({
        id: `req-${args.data.senderId}`,
        senderId: args.data.senderId,
        receiverId: args.data.receiverId,
        sender: { id: args.data.senderId, displayName: 'OtherSender' },
        receiver: { id: args.data.receiverId, displayName: 'Target' },
      }),
    );

    for (let index = 0; index < 10; index += 1) {
      const ok = await call('POST', '/api/v1/friends/requests', limitedUserId, { displayName: 'Target' });
      expect(ok.status).toBe(200);
    }

    const eleventh = await call('POST', '/api/v1/friends/requests', limitedUserId, { displayName: 'Target' });
    expect(eleventh.status).toBe(429);
    expect(eleventh.cacheControl).toBe('no-store');
    expect(eleventh.body).toMatchObject({ success: false, status: 429, code: 'RATE_LIMITED' });

    // Another user from the same IP is not affected by this user's limit.
    const otherUser = await call('POST', '/api/v1/friends/requests', 'rate-limit-other-user', {
      displayName: 'Target',
    });
    expect(otherUser.status).toBe(201);
  });

  it('enforces shared 60/min friendMutationRateLimiter across accept, decline, delete and presence-mode per user', async () => {
    const limitedUserId = 'mutation-rate-limit-shared-user';
    const otherUserId = 'mutation-rate-limit-other-user';
    const requestId = 'req-accept-shared-mutation';
    const declineId = 'req-decline-shared-mutation';
    const pair =
      limitedUserId < 'sender-shared'
        ? { userLowId: limitedUserId, userHighId: 'sender-shared' }
        : { userLowId: 'sender-shared', userHighId: limitedUserId };

    db.friendRequest.findFirst.mockImplementation(async (args?: { where?: { id?: string } }) =>
      args?.where?.id === requestId
        ? requestRow({ id: requestId, status: 'ACCEPTED', senderId: 'sender-shared', receiverId: limitedUserId })
        : requestRow({ id: declineId, status: 'DECLINED', senderId: 'sender-shared', receiverId: limitedUserId }),
    );
    db.friendship.findUnique.mockResolvedValue({
      id: 'fs-shared-mutation',
      ...pair,
      createdAt: new Date('2026-12-20T10:00:00.000Z'),
      lowUser: { id: pair.userLowId, displayName: 'LowUser' },
      highUser: { id: pair.userHighId, displayName: 'HighUser' },
    });

    const endpoints: Array<{ method: string; path: string; body?: unknown; expectedStatus: number }> = [
      { method: 'POST', path: `/api/v1/friends/requests/${requestId}/accept`, expectedStatus: 200 },
      { method: 'POST', path: `/api/v1/friends/requests/${declineId}/decline`, expectedStatus: 200 },
      { method: 'DELETE', path: '/api/v1/friends/friend-shared-mutation-target', expectedStatus: 204 },
      { method: 'PATCH', path: '/api/v1/friends/presence-mode', body: { mode: 'AUTO' }, expectedStatus: 200 },
    ];

    // 15 calls per endpoint = 60 total across all 4 endpoints sharing friendMutationRateLimiter.
    for (const endpoint of endpoints) {
      for (let index = 0; index < 15; index += 1) {
        const result = await call(endpoint.method, endpoint.path, limitedUserId, endpoint.body);
        expect(result.status).toBe(endpoint.expectedStatus);
        expect(result.cacheControl).toBe('no-store');
        if (endpoint.expectedStatus === 200) {
          expect(result.body?.success).toBe(true);
        }
      }
    }

    const callsBefore = {
      update: db.user.update.mock.calls.length,
      deleteMany: db.friendship.deleteMany.mock.calls.length,
      tx: db.$transaction.mock.calls.length,
    };

    // 61st+ request of each endpoint type on the same account is rejected before controller/service execution.
    for (const endpoint of endpoints) {
      const limited = await call(endpoint.method, endpoint.path, limitedUserId, endpoint.body);
      expect(limited.status).toBe(429);
      expect(limited.body.code).toBe('RATE_LIMITED');
      expect(limited.body.success).toBe(false);
      expect(limited.cacheControl).toBe('no-store');
    }
    expect(db.user.update.mock.calls.length).toBe(callsBefore.update);
    expect(db.friendship.deleteMany.mock.calls.length).toBe(callsBefore.deleteMany);
    expect(db.$transaction.mock.calls.length).toBe(callsBefore.tx);

    // Another userId (even from the same IP) has its own bucket and still succeeds on all 4 routes.
    for (const endpoint of endpoints) {
      const ok = await call(endpoint.method, endpoint.path, otherUserId, endpoint.body);
      expect(ok.status).toBe(endpoint.expectedStatus);
    }
  });

  it('returns JSON 404 NOT_FOUND with no-store for unknown friends sub-routes', async () => {
    const result = await call('GET', '/api/v1/friends/unknown/nested', 'some-user');
    expect(result.status).toBe(404);
    expect(result.cacheControl).toBe('no-store');
    expect(result.body).toMatchObject({ success: false, status: 404, code: 'NOT_FOUND' });
  });
});
