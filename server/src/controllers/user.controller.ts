import type { Request, Response } from 'express';

import { z } from 'zod';

import { registerUser } from '../services/user.service.js';
import { ApiError } from '../utils/ApiError.js';

const PASSWORD_COMPLEXITY_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]).{8,128}$/;

const registerSchema = z.object({
  email: z
    .string()
    .trim()
    .email()
    .transform((value) => value.toLowerCase()),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters long')
    .max(128, 'Password must be at most 128 characters long')
    .regex(
      PASSWORD_COMPLEXITY_REGEX,
      'Password must contain at least one uppercase letter, one lowercase letter, one digit, and one special character',
    ),
  displayName: z
    .string()
    .trim()
    .min(3, 'Display name must be at least 3 characters long')
    .max(30, 'Display name must be at most 30 characters long')
    .regex(
      /^[a-zA-Z0-9]+(?:[ _-][a-zA-Z0-9]+)*$/,
      'Display name can only contain letters, numbers, spaces, hyphens, and underscores, and cannot start or end with a separator',
    )
    .transform((value) => value.replace(/\s+/g, ' ')),
});

function formatZodIssues(error: z.ZodError): string {
  return error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`).join(', ');
}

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
