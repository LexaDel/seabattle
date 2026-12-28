import { Router } from 'express';

import { getRatingController } from '../controllers/rating.controller.js';
import { authMiddleware } from '../middleware/auth.middleware.js';
import { verifiedEmailMiddleware } from '../middleware/verifiedEmail.middleware.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();

router.get('/', authMiddleware, asyncHandler(verifiedEmailMiddleware), asyncHandler(getRatingController));

export { router as ratingRoutes };
