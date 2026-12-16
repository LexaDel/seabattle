import type { Request, Response } from 'express';

import { getUserStatsById, registerUser } from '../services/user.service.js';
import { ApiError } from '../utils/ApiError.js';
import { formatZodIssues } from '../utils/validation.js';
import { registerSchema } from '../validation/auth.schema.js';

export async function registerController(req: Request, res: Response): Promise<void> {
  const parseResult = registerSchema.safeParse(req.body);

  if (!parseResult.success) {
    throw new ApiError(formatZodIssues(parseResult.error), 400);
  }

  const user = await registerUser(parseResult.data);

  res.status(201).json({
    success: true,
    data: user,
  });
}

export async function statsController(req: Request, res: Response): Promise<void> {
  const userId = req.userId;

  if (!userId) {
    throw new ApiError('Unauthorized', 401);
  }

  const stats = await getUserStatsById(userId);

  res.status(200).json({
    success: true,
    data: stats,
  });
}
