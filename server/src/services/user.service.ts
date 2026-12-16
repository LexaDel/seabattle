import { hash, Algorithm } from '@node-rs/argon2';

import { logger } from '../logger.js';
import { prisma } from '../prisma.js';
import { ApiError } from '../utils/ApiError.js';
import { isUniqueConstraintError } from '../utils/isUniqueConstraintError.js';
import { sendVerificationEmail } from './emailVerification.service.js';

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
  wins: number;
  losses: number;
}

export async function registerUser(input: RegisterUserInput): Promise<UserDto> {
  const { email, password, displayName } = input;

  const existingByEmail = await prisma.user.findFirst({
    where: { email: { equals: email, mode: 'insensitive' } },
  });

  if (existingByEmail) {
    throw new ApiError('User with this email already exists', 409);
  }

  const existingByDisplayName = await prisma.user.findFirst({
    where: { displayName: { equals: displayName, mode: 'insensitive' } },
  });

  if (existingByDisplayName) {
    throw new ApiError('Display name is already taken', 409);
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
      wins: user.wins,
      losses: user.losses,
    };
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      throw new ApiError('User with this email or display name already exists', 409);
    }

    throw error;
  }
}
