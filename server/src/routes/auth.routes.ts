import { Router } from 'express';

import { loginController, logoutController, meController, refreshController } from '../controllers/auth.controller.js';
import { registerController } from '../controllers/user.controller.js';
import { authMiddleware } from '../middleware/auth.middleware.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { createRateLimiter } from '../utils/rateLimiter.js';

const authRateLimiter = createRateLimiter({
  windowMs: 60_000,
  max: 10,
  keyGenerator: (req) => `${req.ip ?? 'unknown'}:${req.path}`,
});

const router = Router();

router.post('/register', authRateLimiter, asyncHandler(registerController));
router.post('/login', authRateLimiter, asyncHandler(loginController));
router.post('/refresh', authRateLimiter, asyncHandler(refreshController));
router.post('/logout', authMiddleware, asyncHandler(logoutController));
router.get('/me', authMiddleware, asyncHandler(meController));

export { router as authRoutes };
