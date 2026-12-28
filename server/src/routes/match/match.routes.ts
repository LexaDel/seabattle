import { Router } from 'express';

import { getMatchDetailController, listMatchesController } from '../../controllers/analytics/index.js';
import { authMiddleware, verifiedEmailMiddleware } from '../../middleware/auth/index.js';
import { asyncHandler } from '../../utils/asyncHandler.js';

const router = Router();

router.get('/', authMiddleware, asyncHandler(verifiedEmailMiddleware), asyncHandler(listMatchesController));
router.get('/:id', authMiddleware, asyncHandler(verifiedEmailMiddleware), asyncHandler(getMatchDetailController));

export { router as matchRoutes };
