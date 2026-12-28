import type { Request, Response } from 'express';

import { ERROR_CODES } from '@seabattle/game-protocol';

import {
  acceptFriendRequest,
  declineFriendRequest,
  getFriendsOverview,
  removeFriend,
  sendFriendRequest,
  setPresenceMode,
} from '../../services/friends/index.js';
import { ApiError } from '../../utils/ApiError.js';
import { formatZodIssues } from '../../utils/validation.js';
import {
  friendRequestParamsSchema,
  friendUserParamsSchema,
  presenceModeBodySchema,
  sendFriendRequestBodySchema,
} from '../../validation/friends.schema.js';

function requireUserId(req: Request): string {
  if (!req.userId) {
    throw new ApiError('Unauthorized', 401, ERROR_CODES.UNAUTHORIZED);
  }

  return req.userId;
}

export async function listFriendsController(req: Request, res: Response): Promise<void> {
  const userId = requireUserId(req);
  const overview = await getFriendsOverview(userId);

  res.status(200).json({
    success: true,
    data: overview,
  });
}

export async function createFriendRequestController(req: Request, res: Response): Promise<void> {
  const userId = requireUserId(req);
  const parsed = sendFriendRequestBodySchema.safeParse(req.body ?? {});

  if (!parsed.success) {
    throw new ApiError(formatZodIssues(parsed.error), 400, ERROR_CODES.VALIDATION_ERROR);
  }

  const outcome = await sendFriendRequest(userId, parsed.data.displayName);

  res.status(outcome.created ? 201 : 200).json({
    success: true,
    data: { request: outcome.request },
  });
}

export async function acceptFriendRequestController(req: Request, res: Response): Promise<void> {
  const userId = requireUserId(req);
  const parsed = friendRequestParamsSchema.safeParse(req.params);

  if (!parsed.success) {
    throw new ApiError(formatZodIssues(parsed.error), 400, ERROR_CODES.VALIDATION_ERROR);
  }

  const result = await acceptFriendRequest(userId, parsed.data.id);

  res.status(200).json({
    success: true,
    data: result,
  });
}

export async function declineFriendRequestController(req: Request, res: Response): Promise<void> {
  const userId = requireUserId(req);
  const parsed = friendRequestParamsSchema.safeParse(req.params);

  if (!parsed.success) {
    throw new ApiError(formatZodIssues(parsed.error), 400, ERROR_CODES.VALIDATION_ERROR);
  }

  const result = await declineFriendRequest(userId, parsed.data.id);

  res.status(200).json({
    success: true,
    data: result,
  });
}

export async function deleteFriendController(req: Request, res: Response): Promise<void> {
  const userId = requireUserId(req);
  const parsed = friendUserParamsSchema.safeParse(req.params);

  if (!parsed.success) {
    throw new ApiError(formatZodIssues(parsed.error), 400, ERROR_CODES.VALIDATION_ERROR);
  }

  await removeFriend(userId, parsed.data.userId);

  res.status(204).end();
}

export async function updatePresenceModeController(req: Request, res: Response): Promise<void> {
  const userId = requireUserId(req);
  const parsed = presenceModeBodySchema.safeParse(req.body ?? {});

  if (!parsed.success) {
    throw new ApiError(formatZodIssues(parsed.error), 400, ERROR_CODES.VALIDATION_ERROR);
  }

  const result = await setPresenceMode(userId, parsed.data.mode);

  res.status(200).json({
    success: true,
    data: result,
  });
}
