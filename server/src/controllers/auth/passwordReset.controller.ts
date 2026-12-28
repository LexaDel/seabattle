import type { Request, Response } from 'express';

import { requestPasswordReset, resetPassword } from '../../services/auth/passwordReset.service.js';
import { ApiError } from '../../utils/ApiError.js';
import { formatZodIssues } from '../../utils/validation.js';
import { forgotPasswordSchema, resetPasswordSchema } from '../../validation/auth.schema.js';

export async function forgotPasswordController(req: Request, res: Response): Promise<void> {
  const parseResult = forgotPasswordSchema.safeParse(req.body);

  if (!parseResult.success) {
    throw new ApiError(formatZodIssues(parseResult.error), 400);
  }

  await requestPasswordReset(parseResult.data.email);

  res.status(200).json({
    success: true,
    data: { message: 'If an account with this email exists, a password reset link has been sent' },
  });
}

export async function resetPasswordController(req: Request, res: Response): Promise<void> {
  const parseResult = resetPasswordSchema.safeParse(req.body);

  if (!parseResult.success) {
    throw new ApiError(formatZodIssues(parseResult.error), 400);
  }

  await resetPassword(parseResult.data.token, parseResult.data.password);

  res.status(200).json({
    success: true,
    data: { message: 'Password has been reset successfully' },
  });
}
