import { verify, Algorithm } from '@node-rs/argon2';
import jwt from 'jsonwebtoken';
import crypto from 'node:crypto';

import type { UserDto } from '../user/user.service.js';

import { env } from '../../config/env.js';
import { prisma } from '../../prisma.js';
import { ApiError } from '../../utils/ApiError.js';
import { sha256 } from '../../utils/crypto.js';

export interface LoginInput {
  email: string;
  password: string;
}

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
}

export interface LoginResult {
  user: UserDto;
  tokens: TokenPair;
}

// A valid Argon2id hash used to keep login timing similar for unknown emails.
const DUMMY_PASSWORD_HASH =
  '$argon2id$v=19$m=19456,t=2,p=1$obXYGm+6bcBjYMwQDQ0x4g$E+X43eOhnenDnuHgB+GWrni6JS/U4Ue4IBKHDj11Rz4';

export async function login(input: LoginInput): Promise<LoginResult> {
  const { email, password } = input;

  const normalizedEmail = email.toLowerCase().trim();

  const user = await prisma.user.findFirst({
    where: { email: normalizedEmail },
  });

  const isPasswordValid = await verify(user?.passwordHash ?? DUMMY_PASSWORD_HASH, password, {
    algorithm: Algorithm.Argon2id,
  });

  if (!user || !isPasswordValid) {
    throw new ApiError('Invalid email or password', 401);
  }

  const tokens = await createSession(user.id);

  return {
    user: {
      id: user.id,
      email: user.email,
      displayName: user.displayName,
      emailVerified: user.emailVerifiedAt !== null,
      presenceMode: user.presenceMode,
    },
    tokens,
  };
}

export async function logout(refreshToken: string): Promise<void> {
  const refreshTokenHash = sha256(refreshToken);

  await prisma.session.deleteMany({
    where: { refreshTokenHash },
  });
}

export async function logoutAll(userId: string): Promise<void> {
  await prisma.session.deleteMany({
    where: { userId },
  });
}

export async function refresh(refreshToken: string): Promise<TokenPair> {
  const refreshTokenHash = sha256(refreshToken);

  const session = await prisma.session.findFirst({
    where: { refreshTokenHash },
  });

  if (!session || session.expiresAt < new Date()) {
    throw new ApiError('Invalid or expired refresh token', 401);
  }

  await prisma.session.delete({
    where: { id: session.id },
  });

  return createSession(session.userId);
}

export async function getUserById(userId: string): Promise<UserDto> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
  });

  if (!user) {
    throw new ApiError('User not found', 404);
  }

  return {
    id: user.id,
    email: user.email,
    displayName: user.displayName,
    emailVerified: user.emailVerifiedAt !== null,
    presenceMode: user.presenceMode,
  };
}

async function createSession(userId: string): Promise<TokenPair> {
  const accessToken = jwt.sign({ userId }, env.JWT_ACCESS_SECRET, {
    expiresIn: env.ACCESS_TOKEN_TTL_SECONDS,
  });

  const refreshToken = crypto.randomBytes(32).toString('base64url');
  const refreshTokenHash = sha256(refreshToken);
  const expiresAt = new Date(Date.now() + env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000);

  await prisma.session.create({
    data: {
      userId,
      refreshTokenHash,
      expiresAt,
    },
  });

  return { accessToken, refreshToken };
}
