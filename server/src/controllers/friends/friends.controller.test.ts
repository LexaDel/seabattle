import type { Request, Response } from 'express';

import { describe, expect, it, vi } from 'vitest';

import {
  acceptFriendRequestController,
  createFriendRequestController,
  declineFriendRequestController,
  deleteFriendController,
  listFriendsController,
  updatePresenceModeController,
} from './friends.controller.js';

vi.mock('../../services/friends/index.js', () => ({
  acceptFriendRequest: vi.fn(),
  declineFriendRequest: vi.fn(),
  getFriendsOverview: vi.fn(),
  removeFriend: vi.fn(),
  sendFriendRequest: vi.fn(),
  setPresenceMode: vi.fn(),
}));

function makeRes() {
  const json = vi.fn();
  const end = vi.fn();
  const status = vi.fn(() => ({ json, end }));
  return { res: { status, json, end } as unknown as Response, status, json, end };
}

describe('friends.controller defensive branches (direct invocation)', () => {
  it('rejects direct calls without req.userId with 401 UNAUTHORIZED for all six controllers', async () => {
    const req = { body: {}, params: { id: 'r1', userId: 'u1' }, app: { get: () => undefined } } as unknown as Request;

    for (const controller of [
      listFriendsController,
      createFriendRequestController,
      acceptFriendRequestController,
      declineFriendRequestController,
      deleteFriendController,
      updatePresenceModeController,
    ]) {
      await expect(controller(req, makeRes().res)).rejects.toMatchObject({
        statusCode: 401,
        code: 'UNAUTHORIZED',
      });
    }
  });

  it('falls back to {} when req.body is undefined and returns 400 VALIDATION_ERROR on body schemas', async () => {
    const req = {
      userId: 'user-1',
      body: undefined,
      params: {},
      app: { get: () => undefined },
    } as unknown as Request;

    await expect(createFriendRequestController(req, makeRes().res)).rejects.toMatchObject({
      statusCode: 400,
      code: 'VALIDATION_ERROR',
    });
    await expect(updatePresenceModeController(req, makeRes().res)).rejects.toMatchObject({
      statusCode: 400,
      code: 'VALIDATION_ERROR',
    });

    const badParamsReq = {
      userId: 'user-1',
      body: undefined,
      params: { id: '', userId: '' },
      app: { get: () => undefined },
    } as unknown as Request;

    await expect(acceptFriendRequestController(badParamsReq, makeRes().res)).rejects.toMatchObject({ statusCode: 400 });
    await expect(declineFriendRequestController(badParamsReq, makeRes().res)).rejects.toMatchObject({
      statusCode: 400,
    });
    await expect(deleteFriendController(badParamsReq, makeRes().res)).rejects.toMatchObject({ statusCode: 400 });
  });
});
