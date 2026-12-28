import type { Request, Response } from 'express';

import { resendVerificationEmail, verifyEmail } from '../../services/auth/emailVerification.service.js';
import { ApiError } from '../../utils/ApiError.js';
import { formatZodIssues } from '../../utils/validation.js';
import { verifyEmailSchema } from '../../validation/auth.schema.js';

export async function verifyEmailController(req: Request, res: Response): Promise<void> {
  const parseResult = verifyEmailSchema.safeParse(req.body);

  if (!parseResult.success) {
    throw new ApiError(formatZodIssues(parseResult.error), 400);
  }

  await verifyEmail(parseResult.data.token);

  res.status(200).json({
    success: true,
    data: { message: 'Email verified successfully' },
  });
}

export async function resendVerificationController(req: Request, res: Response): Promise<void> {
  const userId = req.userId;

  if (!userId) {
    throw new ApiError('Unauthorized', 401);
  }

  await resendVerificationEmail(userId);

  res.status(200).json({
    success: true,
    data: { message: 'Verification email sent' },
  });
}
