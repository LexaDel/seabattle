import { Router } from 'express';

import {
  getMatchDetailController,
  listMatchesController,
  reportAiMatchController,
} from '../../controllers/analytics/index.js';
import { authMiddleware, verifiedEmailMiddleware } from '../../middleware/auth/index.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { createRateLimiter } from '../../utils/rateLimiter.js';

const aiMatchReportRateLimiter = createRateLimiter({
  windowMs: 60_000,
  max: 30,
  keyGenerator: (req) => `matches:ai:${req.userId ?? req.ip ?? 'unknown'}`,
});

const router = Router();

router.get('/', authMiddleware, asyncHandler(verifiedEmailMiddleware), asyncHandler(listMatchesController));
router.post(
  '/ai',
  authMiddleware,
  asyncHandler(verifiedEmailMiddleware),
  aiMatchReportRateLimiter,
  asyncHandler(reportAiMatchController),
);
router.get('/:id', authMiddleware, asyncHandler(verifiedEmailMiddleware), asyncHandler(getMatchDetailController));

export { router as matchRoutes };
