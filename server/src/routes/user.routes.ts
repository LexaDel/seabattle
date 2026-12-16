import { Router } from 'express';

import { registerController } from '../controllers/user.controller.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();

router.post('/register', asyncHandler(registerController));

export { router as userRoutes };
