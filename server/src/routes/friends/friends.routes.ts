import { Router } from 'express';

import {
  acceptFriendRequestController,
  createFriendRequestController,
  declineFriendRequestController,
  deleteFriendController,
  listFriendsController,
  updatePresenceModeController,
} from '../../controllers/friends/index.js';
import { authMiddleware, verifiedEmailMiddleware } from '../../middleware/auth/index.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { createRateLimiter } from '../../utils/rateLimiter.js';

const friendRequestRateLimiter = createRateLimiter({
  windowMs: 60_000,
  max: 10,
  keyGenerator: (req) => `friends:request:${req.userId ?? req.ip ?? 'unknown'}`,
});

const friendMutationRateLimiter = createRateLimiter({
  windowMs: 60_000,
  max: 60,
  keyGenerator: (req) => `friends:mutation:${req.userId ?? req.ip ?? 'unknown'}`,
});

const router = Router();

router.get('/', authMiddleware, asyncHandler(verifiedEmailMiddleware), asyncHandler(listFriendsController));
router.post(
  '/requests',
  authMiddleware,
  asyncHandler(verifiedEmailMiddleware),
  friendRequestRateLimiter,
  asyncHandler(createFriendRequestController),
);
router.post(
  '/requests/:id/accept',
  authMiddleware,
  asyncHandler(verifiedEmailMiddleware),
  friendMutationRateLimiter,
  asyncHandler(acceptFriendRequestController),
);
router.post(
  '/requests/:id/decline',
  authMiddleware,
  asyncHandler(verifiedEmailMiddleware),
  friendMutationRateLimiter,
  asyncHandler(declineFriendRequestController),
);
router.delete(
  '/:userId',
  authMiddleware,
  asyncHandler(verifiedEmailMiddleware),
  friendMutationRateLimiter,
  asyncHandler(deleteFriendController),
);
router.patch(
  '/presence-mode',
  authMiddleware,
  asyncHandler(verifiedEmailMiddleware),
  friendMutationRateLimiter,
  asyncHandler(updatePresenceModeController),
);

export { router as friendRoutes };
