import type { Request, Response } from 'express';

import { ERROR_CODES } from '@seabattle/game-protocol';

import {
  acceptFriendRequest,
  declineFriendRequest,
  getFriendsOverview,
  removeFriend,
  sendFriendRequest,
  setPresenceMode,
  type FriendsRealtimeNotifier,
} from '../../services/friends/index.js';
import { defaultInviteService, InviteService } from '../../services/invites/index.js';
import { defaultPresenceService, PresenceService } from '../../services/presence/index.js';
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

function resolvePresenceService(req: Request): PresenceService {
  const candidate: unknown = req.app.get('presenceService');
  return candidate instanceof PresenceService ? candidate : defaultPresenceService;
}

function resolveInviteService(req: Request): InviteService {
  const candidate: unknown = req.app.get('inviteService');
  return candidate instanceof InviteService ? candidate : defaultInviteService;
}

function resolveFriendsNotifier(req: Request): FriendsRealtimeNotifier | undefined {
  const candidate: unknown = req.app.get('friendsRealtimeNotifier');

  if (
    candidate !== null &&
    typeof candidate === 'object' &&
    'requestNew' in candidate &&
    'requestUpdated' in candidate &&
    'friendRemoved' in candidate
  ) {
    return candidate as FriendsRealtimeNotifier;
  }

  return undefined;
}

export async function listFriendsController(req: Request, res: Response): Promise<void> {
  const userId = requireUserId(req);
  const presenceService = resolvePresenceService(req);
  const overview = await getFriendsOverview(userId, undefined, (id) => presenceService.isPresent(id));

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

  const outcome = await sendFriendRequest(userId, parsed.data.displayName, undefined, resolveFriendsNotifier(req));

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

  const result = await acceptFriendRequest(userId, parsed.data.id, undefined, resolveFriendsNotifier(req));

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

  const result = await declineFriendRequest(userId, parsed.data.id, undefined, resolveFriendsNotifier(req));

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

  const targetUserId = parsed.data.userId;

  await removeFriend(userId, targetUserId, undefined, {
    onCommitted: (committed) => {
      if (committed.deletedFriendshipCount > 0) {
        const notifier = resolveFriendsNotifier(req);
        notifier?.friendRemoved(userId, targetUserId);
        notifier?.friendRemoved(targetUserId, userId);
      }

      if (committed.cancelledInvites.length > 0) {
        resolveInviteService(req).notifyCancelledInvites(committed.cancelledInvites);
      }
    },
  });

  res.status(204).end();
}

export async function updatePresenceModeController(req: Request, res: Response): Promise<void> {
  const userId = requireUserId(req);
  const parsed = presenceModeBodySchema.safeParse(req.body ?? {});

  if (!parsed.success) {
    throw new ApiError(formatZodIssues(parsed.error), 400, ERROR_CODES.VALIDATION_ERROR);
  }

  const presenceService = resolvePresenceService(req);
  const result = await setPresenceMode(userId, parsed.data.mode, undefined, (uid, mode) =>
    presenceService.setMode(uid, mode),
  );

  res.status(200).json({
    success: true,
    data: result,
  });
}
