import { Router } from 'express';

import { getRatingController } from '../../controllers/rating/index.js';
import { authMiddleware, verifiedEmailMiddleware } from '../../middleware/auth/index.js';
import { asyncHandler } from '../../utils/asyncHandler.js';

const router = Router();

router.get('/', authMiddleware, asyncHandler(verifiedEmailMiddleware), asyncHandler(getRatingController));

export { router as ratingRoutes };
