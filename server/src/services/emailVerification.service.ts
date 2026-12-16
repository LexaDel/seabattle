import { env } from '../config/env.js';
import { prisma } from '../prisma.js';
import { ApiError } from '../utils/ApiError.js';
import { generateToken, sha256 } from '../utils/crypto.js';
import { sendMail, type MailMessage } from './mail.service.js';

export const VERIFICATION_TOKEN_TTL_MS = 24 * 60 * 60 * 1000;
export const RESEND_COOLDOWN_MS = 60 * 1000;
export const RESEND_WINDOW_MS = 60 * 60 * 1000;
export const RESEND_MAX_PER_WINDOW = 5;

export interface VerificationRecipient {
  id: string;
  email: string;
}

export function buildVerificationLink(token: string): string {
  const url = new URL('/verify-email', env.APP_URL);
  url.searchParams.set('token', token);
  return url.toString();
}

export function createVerificationEmail(token: string): Omit<MailMessage, 'to'> {
  const link = buildVerificationLink(token);

  return {
    subject: 'Подтвердите email в Seabattle',
    text: `Здравствуйте!\n\nПодтвердите адрес электронной почты, перейдя по ссылке:\n${link}\n\nСсылка действует 24 часа. Если вы не регистрировались, просто проигнорируйте это письмо.`,
    html: `<p>Здравствуйте!</p><p>Подтвердите адрес электронной почты, перейдя по ссылке: <a href="${link}">${link}</a></p><p>Ссылка действует 24 часа. Если вы не регистрировались, просто проигнорируйте это письмо.</p>`,
  };
}

export async function sendVerificationEmail(user: VerificationRecipient): Promise<void> {
  const now = new Date();
  const token = generateToken();
  const email = createVerificationEmail(token);

  await prisma.emailToken.updateMany({
    where: { userId: user.id, type: 'VERIFY_EMAIL', usedAt: null },
    data: { usedAt: now },
  });

  await prisma.emailToken.create({
    data: {
      userId: user.id,
      type: 'VERIFY_EMAIL',
      tokenHash: sha256(token),
      expiresAt: new Date(now.getTime() + VERIFICATION_TOKEN_TTL_MS),
    },
  });

  await sendMail({ to: user.email, ...email });
}

export async function resendVerificationEmail(userId: string): Promise<void> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
  });

  if (!user) {
    throw new ApiError('User not found', 404);
  }

  if (user.emailVerifiedAt) {
    throw new ApiError('Email is already verified', 409);
  }

  const now = new Date();
  const latestToken = await prisma.emailToken.findFirst({
    where: { userId, type: 'VERIFY_EMAIL' },
    orderBy: { createdAt: 'desc' },
  });

  if (latestToken && now.getTime() - latestToken.createdAt.getTime() < RESEND_COOLDOWN_MS) {
    throw new ApiError('Please wait before requesting another verification email', 429);
  }

  const recentTokens = await prisma.emailToken.count({
    where: {
      userId,
      type: 'VERIFY_EMAIL',
      createdAt: { gte: new Date(now.getTime() - RESEND_WINDOW_MS) },
    },
  });

  if (recentTokens >= RESEND_MAX_PER_WINDOW) {
    throw new ApiError('Too many verification emails requested, try again later', 429);
  }

  await sendVerificationEmail({ id: user.id, email: user.email });
}

export async function verifyEmail(token: string): Promise<void> {
  const tokenHash = sha256(token);
  const emailToken = await prisma.emailToken.findUnique({
    where: { tokenHash },
  });

  if (
    !emailToken ||
    emailToken.type !== 'VERIFY_EMAIL' ||
    emailToken.usedAt !== null ||
    emailToken.expiresAt.getTime() <= Date.now()
  ) {
    throw new ApiError('Invalid or expired verification token', 400);
  }

  const now = new Date();

  await prisma.$transaction(async (tx) => {
    const consumed = await tx.emailToken.updateMany({
      where: { id: emailToken.id, usedAt: null },
      data: { usedAt: now },
    });

    if (consumed.count === 0) {
      throw new ApiError('Invalid or expired verification token', 400);
    }

    await tx.user.updateMany({
      where: { id: emailToken.userId, emailVerifiedAt: null },
      data: { emailVerifiedAt: now },
    });

    await tx.emailToken.updateMany({
      where: { userId: emailToken.userId, type: 'VERIFY_EMAIL', usedAt: null },
      data: { usedAt: now },
    });
  });
}
