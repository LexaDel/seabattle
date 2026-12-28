import type { Request, Response } from 'express';

import { getUserById, login, logout, refresh } from '../../services/auth/auth.service.js';
import { ApiError } from '../../utils/ApiError.js';
import { formatZodIssues } from '../../utils/validation.js';
import { loginSchema, refreshSchema } from '../../validation/auth.schema.js';

export async function loginController(req: Request, res: Response): Promise<void> {
  const parseResult = loginSchema.safeParse(req.body);

  if (!parseResult.success) {
    throw new ApiError(formatZodIssues(parseResult.error), 400);
  }

  const result = await login(parseResult.data);

  res.status(200).json({
    success: true,
    data: result,
  });
}

export async function logoutController(req: Request, res: Response): Promise<void> {
  const parseResult = refreshSchema.safeParse(req.body);

  if (!parseResult.success) {
    throw new ApiError(formatZodIssues(parseResult.error), 400);
  }

  await logout(parseResult.data.refreshToken);

  res.status(200).json({
    success: true,
    data: { message: 'Logged out successfully' },
  });
}

export async function refreshController(req: Request, res: Response): Promise<void> {
  const parseResult = refreshSchema.safeParse(req.body);

  if (!parseResult.success) {
    throw new ApiError(formatZodIssues(parseResult.error), 400);
  }

  const tokens = await refresh(parseResult.data.refreshToken);

  res.status(200).json({
    success: true,
    data: tokens,
  });
}

export async function meController(req: Request, res: Response): Promise<void> {
  const userId = req.userId;

  if (!userId) {
    throw new ApiError('Unauthorized', 401);
  }

  const user = await getUserById(userId);

  res.status(200).json({
    success: true,
    data: user,
  });
}
