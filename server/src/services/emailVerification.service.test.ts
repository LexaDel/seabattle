import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockEnv = vi.hoisted(() => ({
  APP_URL: 'https://seabattle.example.com',
}));

vi.mock('../config/env.js', () => ({ env: mockEnv }));

vi.mock('../prisma.js', () => ({
  prisma: {
    user: {
      findUnique: vi.fn(),
      updateMany: vi.fn(),
    },
    emailToken: {
      updateMany: vi.fn(),
      create: vi.fn(),
      findFirst: vi.fn(),
      count: vi.fn(),
      findUnique: vi.fn(),
    },
    $transaction: vi.fn(),
  },
}));

vi.mock('./mail.service.js', () => ({
  sendMail: vi.fn(),
}));

import { prisma } from '../prisma.js';
import { sha256 } from '../utils/crypto.js';
import {
  RESEND_COOLDOWN_MS,
  RESEND_MAX_PER_WINDOW,
  RESEND_WINDOW_MS,
  VERIFICATION_TOKEN_TTL_MS,
  buildVerificationLink,
  createVerificationEmail,
  resendVerificationEmail,
  sendVerificationEmail,
  verifyEmail,
} from './emailVerification.service.js';
import { sendMail } from './mail.service.js';

const createUser = (overrides: Partial<Record<string, unknown>> = {}) => ({
  id: 'user-1',
  email: 'test@example.com',
  displayName: 'Test User',
  passwordHash: 'hashed-password',
  emailVerifiedAt: null,
  wins: 0,
  losses: 0,
  createdAt: new Date(),
  ...overrides,
});

const createEmailToken = (overrides: Partial<Record<string, unknown>> = {}) => ({
  id: 'token-1',
  userId: 'user-1',
  type: 'VERIFY_EMAIL',
  tokenHash: 'hash',
  expiresAt: new Date(Date.now() + VERIFICATION_TOKEN_TTL_MS),
  usedAt: null,
  createdAt: new Date(),
  ...overrides,
});

const extractToken = (value: string): string => {
  const match = value.match(/token=([A-Za-z0-9_-]+)/);
  if (!match) {
    throw new Error(`Token not found in ${value}`);
  }
  return match[1];
};

describe('verification email content', () => {
  it('builds a link to the client app', () => {
    expect(buildVerificationLink('abc')).toBe('https://seabattle.example.com/verify-email?token=abc');
  });

  it('includes the link in text and html bodies', () => {
    const email = createVerificationEmail('abc');

    expect(email.subject).toContain('Seabattle');
    expect(email.text).toContain('https://seabattle.example.com/verify-email?token=abc');
    expect(email.html).toContain('https://seabattle.example.com/verify-email?token=abc');
  });
});

describe('sendVerificationEmail', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(prisma.emailToken.updateMany).mockResolvedValue({ count: 1 });
    vi.mocked(prisma.emailToken.create).mockResolvedValue(createEmailToken());
    vi.mocked(sendMail).mockResolvedValue(undefined);
  });

  it('invalidates previous tokens, stores a hashed token and sends the email', async () => {
    await sendVerificationEmail({ id: 'user-1', email: 'test@example.com' });

    expect(prisma.emailToken.updateMany).toHaveBeenCalledWith({
      where: { userId: 'user-1', type: 'VERIFY_EMAIL', usedAt: null },
      data: { usedAt: expect.any(Date) as unknown as Date },
    });
    expect(prisma.emailToken.create).toHaveBeenCalledTimes(1);

    const createCall = vi.mocked(prisma.emailToken.create).mock.calls[0][0];
    expect(createCall.data.userId).toBe('user-1');
    expect(createCall.data.type).toBe('VERIFY_EMAIL');
    expect(createCall.data.tokenHash).toMatch(/^[a-f0-9]{64}$/);
    expect(createCall.data.expiresAt.getTime()).toBeGreaterThan(Date.now() + VERIFICATION_TOKEN_TTL_MS - 60_000);

    expect(sendMail).toHaveBeenCalledTimes(1);
    const mail = vi.mocked(sendMail).mock.calls[0][0];
    expect(mail.to).toBe('test@example.com');

    const token = extractToken(mail.html);
    expect(sha256(token)).toBe(createCall.data.tokenHash);
    expect(mail.text).toContain(token);
  });

  it('propagates mail transport errors', async () => {
    vi.mocked(sendMail).mockRejectedValue(new Error('mail outage'));

    await expect(sendVerificationEmail({ id: 'user-1', email: 'test@example.com' })).rejects.toThrow('mail outage');
  });
});

describe('resendVerificationEmail', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(prisma.emailToken.updateMany).mockResolvedValue({ count: 1 });
    vi.mocked(prisma.emailToken.create).mockResolvedValue(createEmailToken());
    vi.mocked(sendMail).mockResolvedValue(undefined);
  });

  it('rejects an unknown user', async () => {
    vi.mocked(prisma.user.findUnique).mockResolvedValue(null);

    await expect(resendVerificationEmail('missing')).rejects.toThrow('User not found');
    expect(sendMail).not.toHaveBeenCalled();
  });

  it('rejects when the email is already verified', async () => {
    vi.mocked(prisma.user.findUnique).mockResolvedValue(createUser({ emailVerifiedAt: new Date() }));

    await expect(resendVerificationEmail('user-1')).rejects.toThrow('Email is already verified');
    expect(sendMail).not.toHaveBeenCalled();
  });

  it('enforces the resend cooldown', async () => {
    vi.mocked(prisma.user.findUnique).mockResolvedValue(createUser());
    vi.mocked(prisma.emailToken.findFirst).mockResolvedValue(
      createEmailToken({ createdAt: new Date(Date.now() - RESEND_COOLDOWN_MS / 2) }),
    );

    await expect(resendVerificationEmail('user-1')).rejects.toThrow('Please wait');
    expect(prisma.emailToken.count).not.toHaveBeenCalled();
    expect(sendMail).not.toHaveBeenCalled();
  });

  it('limits the number of emails per hour', async () => {
    vi.mocked(prisma.user.findUnique).mockResolvedValue(createUser());
    vi.mocked(prisma.emailToken.findFirst).mockResolvedValue(
      createEmailToken({ createdAt: new Date(Date.now() - RESEND_COOLDOWN_MS - 1000) }),
    );
    vi.mocked(prisma.emailToken.count).mockResolvedValue(RESEND_MAX_PER_WINDOW);

    await expect(resendVerificationEmail('user-1')).rejects.toThrow('Too many verification emails');
    expect(prisma.emailToken.count).toHaveBeenCalledWith({
      where: {
        userId: 'user-1',
        type: 'VERIFY_EMAIL',
        createdAt: { gte: expect.any(Date) as unknown as Date },
      },
    });
    expect(sendMail).not.toHaveBeenCalled();
  });

  it('sends a new verification email when allowed', async () => {
    vi.mocked(prisma.user.findUnique).mockResolvedValue(createUser());
    vi.mocked(prisma.emailToken.findFirst).mockResolvedValue(null);
    vi.mocked(prisma.emailToken.count).mockResolvedValue(0);

    await resendVerificationEmail('user-1');

    expect(prisma.emailToken.create).toHaveBeenCalledTimes(1);
    expect(sendMail).toHaveBeenCalledWith(expect.objectContaining({ to: 'test@example.com' }));
    const date = new Date(Date.now() - RESEND_WINDOW_MS);
    expect(prisma.emailToken.count).toHaveBeenCalledWith({
      where: {
        userId: 'user-1',
        type: 'VERIFY_EMAIL',
        createdAt: { gte: expect.any(Date) as unknown as Date },
      },
    });
    const countCall = vi.mocked(prisma.emailToken.count).mock.calls[0][0];
    const gte = countCall.where.createdAt.gte as Date;
    expect(Math.abs(gte.getTime() - date.getTime())).toBeLessThan(1000);
  });
});

describe('verifyEmail', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(prisma.$transaction).mockImplementation(async (callback) => {
      if (typeof callback !== 'function') {
        throw new Error('Expected interactive transaction');
      }
      return callback(prisma as never);
    });
    vi.mocked(prisma.emailToken.updateMany).mockResolvedValue({ count: 1 });
    vi.mocked(prisma.user.updateMany).mockResolvedValue({ count: 1 });
  });

  it('marks the token as used and verifies the user email', async () => {
    vi.mocked(prisma.emailToken.findUnique).mockResolvedValue(createEmailToken());

    await verifyEmail('valid-token');

    expect(prisma.emailToken.findUnique).toHaveBeenCalledWith({
      where: { tokenHash: sha256('valid-token') },
    });
    expect(prisma.emailToken.updateMany).toHaveBeenNthCalledWith(1, {
      where: { id: 'token-1', usedAt: null },
      data: { usedAt: expect.any(Date) as unknown as Date },
    });
    expect(prisma.user.updateMany).toHaveBeenCalledWith({
      where: { id: 'user-1', emailVerifiedAt: null },
      data: { emailVerifiedAt: expect.any(Date) as unknown as Date },
    });
    expect(prisma.emailToken.updateMany).toHaveBeenNthCalledWith(2, {
      where: { userId: 'user-1', type: 'VERIFY_EMAIL', usedAt: null },
      data: { usedAt: expect.any(Date) as unknown as Date },
    });
  });

  it('rejects an unknown token', async () => {
    vi.mocked(prisma.emailToken.findUnique).mockResolvedValue(null);

    await expect(verifyEmail('unknown')).rejects.toThrow('Invalid or expired verification token');
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('rejects a token of a different type', async () => {
    vi.mocked(prisma.emailToken.findUnique).mockResolvedValue(createEmailToken({ type: 'RESET_PASSWORD' }));

    await expect(verifyEmail('token')).rejects.toThrow('Invalid or expired verification token');
  });

  it('rejects an already used token', async () => {
    vi.mocked(prisma.emailToken.findUnique).mockResolvedValue(createEmailToken({ usedAt: new Date() }));

    await expect(verifyEmail('token')).rejects.toThrow('Invalid or expired verification token');
  });

  it('rejects an expired token', async () => {
    vi.mocked(prisma.emailToken.findUnique).mockResolvedValue(
      createEmailToken({ expiresAt: new Date(Date.now() - 1000) }),
    );

    await expect(verifyEmail('token')).rejects.toThrow('Invalid or expired verification token');
  });

  it('rejects when the token was consumed concurrently', async () => {
    vi.mocked(prisma.emailToken.findUnique).mockResolvedValue(createEmailToken());
    vi.mocked(prisma.emailToken.updateMany).mockResolvedValue({ count: 0 });

    await expect(verifyEmail('token')).rejects.toThrow('Invalid or expired verification token');
    expect(prisma.user.updateMany).not.toHaveBeenCalled();
  });
});
