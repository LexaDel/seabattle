import type { Request, Response } from 'express';

import { getUserStatsById, registerUser } from '../../services/user/user.service.js';
import { ApiError } from '../../utils/ApiError.js';
import { formatZodIssues } from '../../utils/validation.js';
import { registerSchema } from '../../validation/auth.schema.js';

export async function registerController(req: Request, res: Response): Promise<void> {
  const parseResult = registerSchema.safeParse(req.body);

  if (!parseResult.success) {
    throw new ApiError(formatZodIssues(parseResult.error), 400);
  }

  await registerUser(parseResult.data);

  res.status(202).json({
    success: true,
    data: { message: 'If registration is possible, a verification email will be sent' },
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
