import { hash, Algorithm } from '@node-rs/argon2';
import { Request, Response } from 'express';
import { z } from 'zod';

import { prisma } from '../prisma.js';
import { ApiError } from '../utils/ApiError.js';

const registerSchema = z.object({
  email: z.string().trim().email().transform((value) => value.toLowerCase()),
  password: z.string().min(8),
  displayName: z.string().min(1).transform((value) => value.trim()),
});

function formatZodIssues(error: z.ZodError): string {
  return error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`).join(', ');
}

export async function registerController(req: Request, res: Response): Promise<void> {
  const parseResult = registerSchema.safeParse(req.body);

  if (!parseResult.success) {
    throw new ApiError(formatZodIssues(parseResult.error), 400);
  }

  const { email, password, displayName } = parseResult.data;
  const passwordHash = await hash(password, { algorithm: Algorithm.Argon2id });

  try {
    const user = await prisma.user.create({
      data: {
        email,
        passwordHash,
        displayName,
      },
    });

    res.status(201).json({
      success: true,
      data: {
        id: user.id,
        email: user.email,
        displayName: user.displayName,
        wins: user.wins,
        losses: user.losses,
      },
    });
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      throw new ApiError('User with this email or display name already exists', 409);
    }
    throw error;
  }
}

function isUniqueConstraintError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code: string }).code === 'P2002'
  );
}
