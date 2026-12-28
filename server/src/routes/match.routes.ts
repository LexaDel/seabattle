import { Router } from 'express';

import { getMatchDetailController, listMatchesController } from '../controllers/match.controller.js';
import { authMiddleware } from '../middleware/auth.middleware.js';
import { verifiedEmailMiddleware } from '../middleware/verifiedEmail.middleware.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();

router.get('/', authMiddleware, asyncHandler(verifiedEmailMiddleware), asyncHandler(listMatchesController));
router.get('/:id', authMiddleware, asyncHandler(verifiedEmailMiddleware), asyncHandler(getMatchDetailController));

export { router as matchRoutes };
