import { hash, Algorithm } from '@node-rs/argon2';

import { env } from '../config/env.js';
import { logger } from '../logger.js';
import { prisma } from '../prisma.js';
import { ApiError } from '../utils/ApiError.js';
import { generateToken, sha256 } from '../utils/crypto.js';
import { sendMail, type MailMessage } from './mail.service.js';

export const PASSWORD_RESET_TOKEN_TTL_MS = 60 * 60 * 1000;
export const PASSWORD_RESET_REQUEST_COOLDOWN_MS = 60 * 1000;
export const PASSWORD_RESET_REQUEST_WINDOW_MS = 60 * 60 * 1000;
export const PASSWORD_RESET_MAX_REQUESTS_PER_WINDOW = 5;

export function buildPasswordResetLink(token: string): string {
  const url = new URL('/reset-password', env.APP_URL);
  url.searchParams.set('token', token);
  return url.toString();
}

export function createPasswordResetEmail(token: string): Omit<MailMessage, 'to'> {
  const link = buildPasswordResetLink(token);

  return {
    subject: 'Сброс пароля в Seabattle',
    text: `Здравствуйте!\n\nДля установки нового пароля перейдите по ссылке:\n${link}\n\nСсылка действует 1 час. Если вы не запрашивали сброс пароля, просто проигнорируйте это письмо.`,
    html: `<p>Здравствуйте!</p><p>Для установки нового пароля перейдите по ссылке: <a href="${link}">${link}</a></p><p>Ссылка действует 1 час. Если вы не запрашивали сброс пароля, просто проигнорируйте это письмо.</p>`,
  };
}

export async function requestPasswordReset(email: string): Promise<void> {
  const user = await prisma.user.findFirst({
    where: { email: { equals: email, mode: 'insensitive' } },
  });

  if (!user) {
    return;
  }

  const now = new Date();
  const latestToken = await prisma.emailToken.findFirst({
    where: { userId: user.id, type: 'RESET_PASSWORD' },
    orderBy: { createdAt: 'desc' },
  });

  if (latestToken && now.getTime() - latestToken.createdAt.getTime() < PASSWORD_RESET_REQUEST_COOLDOWN_MS) {
    return;
  }

  const recentTokens = await prisma.emailToken.count({
    where: {
      userId: user.id,
      type: 'RESET_PASSWORD',
      createdAt: { gte: new Date(now.getTime() - PASSWORD_RESET_REQUEST_WINDOW_MS) },
    },
  });

  if (recentTokens >= PASSWORD_RESET_MAX_REQUESTS_PER_WINDOW) {
    return;
  }

  const token = generateToken();
  const message = createPasswordResetEmail(token);

  await prisma.emailToken.updateMany({
    where: { userId: user.id, type: 'RESET_PASSWORD', usedAt: null },
    data: { usedAt: now },
  });

  await prisma.emailToken.create({
    data: {
      userId: user.id,
      type: 'RESET_PASSWORD',
      tokenHash: sha256(token),
      expiresAt: new Date(now.getTime() + PASSWORD_RESET_TOKEN_TTL_MS),
    },
  });

  try {
    await sendMail({ to: user.email, ...message });
  } catch (error) {
    logger.error('Failed to send password reset email', {
      userId: user.id,
      error: error instanceof Error ? error.message : String(error),
    });
  }
}

export async function resetPassword(token: string, password: string): Promise<void> {
  const tokenHash = sha256(token);
  const emailToken = await prisma.emailToken.findUnique({
    where: { tokenHash },
  });

  if (
    !emailToken ||
    emailToken.type !== 'RESET_PASSWORD' ||
    emailToken.usedAt !== null ||
    emailToken.expiresAt.getTime() <= Date.now()
  ) {
    throw new ApiError('Invalid or expired password reset token', 400);
  }

  const passwordHash = await hash(password, { algorithm: Algorithm.Argon2id });
  const now = new Date();

  await prisma.$transaction(async (tx) => {
    const consumed = await tx.emailToken.updateMany({
      where: { id: emailToken.id, usedAt: null },
      data: { usedAt: now },
    });

    if (consumed.count === 0) {
      throw new ApiError('Invalid or expired password reset token', 400);
    }

    await tx.user.update({
      where: { id: emailToken.userId },
      data: { passwordHash },
    });

    await tx.session.deleteMany({
      where: { userId: emailToken.userId },
    });

    await tx.emailToken.updateMany({
      where: { userId: emailToken.userId, type: 'RESET_PASSWORD', usedAt: null },
      data: { usedAt: now },
    });
  });
}
