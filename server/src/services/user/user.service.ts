import { hash, Algorithm } from '@node-rs/argon2';

import { logger } from '../../logger.js';
import { prisma } from '../../prisma.js';
import { ApiError } from '../../utils/ApiError.js';
import { isUniqueConstraintError } from '../../utils/isUniqueConstraintError.js';
import { sendVerificationEmail } from '../auth/emailVerification.service.js';

export interface RegisterUserInput {
  email: string;
  password: string;
  displayName: string;
}

export interface UserDto {
  id: string;
  email: string;
  displayName: string;
  emailVerified: boolean;
  presenceMode: 'AUTO' | 'INVISIBLE';
}

export interface UserStatsDto {
  wins: number;
  losses: number;
}

export const EMAIL_VERIFICATION_REQUIRED_MESSAGE = 'Email verification is required for online play and statistics';

export async function isEmailVerified(userId: string): Promise<boolean> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { emailVerifiedAt: true },
  });

  return user?.emailVerifiedAt != null;
}

export async function getUserPresenceMode(userId: string): Promise<'AUTO' | 'INVISIBLE'> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { presenceMode: true },
  });

  return user?.presenceMode ?? 'AUTO';
}

export async function getUserStatsById(userId: string): Promise<UserStatsDto> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { wins: true, losses: true },
  });

  if (!user) {
    throw new ApiError('User not found', 404);
  }

  return { wins: user.wins, losses: user.losses };
}

export async function registerUser(input: RegisterUserInput): Promise<UserDto | null> {
  const email = input.email.toLowerCase().trim();
  const displayName = input.displayName.trim();
  const { password } = input;

  const existingByEmail = await prisma.user.findFirst({
    where: { email },
  });

  if (existingByEmail) {
    return null;
  }

  const existingByDisplayName = await prisma.$queryRaw<{ id: string }[]>`
    SELECT id FROM users WHERE LOWER(display_name) = LOWER(${displayName}) LIMIT 1
  `;

  if (existingByDisplayName.length > 0) {
    return null;
  }

  const passwordHash = await hash(password, { algorithm: Algorithm.Argon2id });

  try {
    const user = await prisma.user.create({
      data: {
        email,
        passwordHash,
        displayName,
      },
    });

    try {
      await sendVerificationEmail({ id: user.id, email: user.email });
    } catch (error) {
      logger.error('Failed to send verification email', {
        userId: user.id,
        error: error instanceof Error ? error.message : String(error),
      });
    }

    return {
      id: user.id,
      email: user.email,
      displayName: user.displayName,
      emailVerified: user.emailVerifiedAt !== null,
      presenceMode: user.presenceMode,
    };
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      return null;
    }

    throw error;
  }
}
