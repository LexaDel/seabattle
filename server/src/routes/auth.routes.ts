import { Router } from 'express';

import { loginController, logoutController, meController, refreshController } from '../controllers/auth.controller.js';
import { resendVerificationController, verifyEmailController } from '../controllers/emailVerification.controller.js';
import { forgotPasswordController, resetPasswordController } from '../controllers/passwordReset.controller.js';
import { registerController } from '../controllers/user.controller.js';
import { authMiddleware } from '../middleware/auth.middleware.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { createRateLimiter } from '../utils/rateLimiter.js';

const authRateLimiter = createRateLimiter({
  windowMs: 60_000,
  max: 10,
  keyGenerator: (req) => `${req.ip ?? 'unknown'}:${req.path}`,
});

const resendVerificationRateLimiter = createRateLimiter({
  windowMs: 15 * 60_000,
  max: 5,
  keyGenerator: (req) => `resend:${String(req.userId)}`,
});

const forgotPasswordRateLimiter = createRateLimiter({
  windowMs: 15 * 60_000,
  max: 5,
  keyGenerator: (req) => `${req.ip ?? 'unknown'}:${req.path}`,
});

const router = Router();

router.post('/register', authRateLimiter, asyncHandler(registerController));
router.post('/login', authRateLimiter, asyncHandler(loginController));
router.post('/refresh', authRateLimiter, asyncHandler(refreshController));
router.post('/logout', authMiddleware, asyncHandler(logoutController));
router.get('/me', authMiddleware, asyncHandler(meController));
router.post('/verify-email', authRateLimiter, asyncHandler(verifyEmailController));
router.post(
  '/resend-verification',
  authMiddleware,
  resendVerificationRateLimiter,
  asyncHandler(resendVerificationController),
);
router.post('/forgot-password', forgotPasswordRateLimiter, asyncHandler(forgotPasswordController));
router.post('/reset-password', authRateLimiter, asyncHandler(resetPasswordController));

export { router as authRoutes };
