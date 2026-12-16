import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockEnv = vi.hoisted(() => ({
  APP_URL: 'https://seabattle.example.com',
}));

vi.mock('../config/env.js', () => ({ env: mockEnv }));

vi.mock('../prisma.js', () => ({
  prisma: {
    user: {
      findFirst: vi.fn(),
      update: vi.fn(),
    },
    emailToken: {
      updateMany: vi.fn(),
      create: vi.fn(),
      findFirst: vi.fn(),
      count: vi.fn(),
      findUnique: vi.fn(),
    },
    session: {
      deleteMany: vi.fn(),
    },
    $transaction: vi.fn(),
  },
}));

vi.mock('@node-rs/argon2', () => ({
  hash: vi.fn(),
  Algorithm: { Argon2id: 'Argon2id' },
}));

vi.mock('../logger.js', () => ({
  logger: {
    debug: vi.fn(),
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  },
}));

vi.mock('./mail.service.js', () => ({
  sendMail: vi.fn(),
}));

import { hash } from '@node-rs/argon2';

import { logger } from '../logger.js';
import { prisma } from '../prisma.js';
import { sha256 } from '../utils/crypto.js';
import { sendMail } from './mail.service.js';
import {
  PASSWORD_RESET_MAX_REQUESTS_PER_WINDOW,
  PASSWORD_RESET_REQUEST_COOLDOWN_MS,
  PASSWORD_RESET_TOKEN_TTL_MS,
  buildPasswordResetLink,
  createPasswordResetEmail,
  requestPasswordReset,
  resetPassword,
} from './passwordReset.service.js';

const createUser = () => ({
  id: 'user-1',
  email: 'test@example.com',
  displayName: 'Test User',
  passwordHash: 'old-password-hash',
  emailVerifiedAt: new Date(),
  wins: 0,
  losses: 0,
  createdAt: new Date(),
});

const createEmailToken = (overrides: Partial<Record<string, unknown>> = {}) => ({
  id: 'token-1',
  userId: 'user-1',
  type: 'RESET_PASSWORD',
  tokenHash: 'hash',
  expiresAt: new Date(Date.now() + PASSWORD_RESET_TOKEN_TTL_MS),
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

describe('password reset email content', () => {
  it('builds a link to the client app', () => {
    expect(buildPasswordResetLink('abc')).toBe('https://seabattle.example.com/reset-password?token=abc');
  });

  it('includes the link and lifetime in text and html bodies', () => {
    const email = createPasswordResetEmail('abc');

    expect(email.subject).toContain('Seabattle');
    expect(email.text).toContain('https://seabattle.example.com/reset-password?token=abc');
    expect(email.text).toContain('1 час');
    expect(email.html).toContain('https://seabattle.example.com/reset-password?token=abc');
  });
});

describe('requestPasswordReset', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(prisma.emailToken.updateMany).mockResolvedValue({ count: 1 });
    vi.mocked(prisma.emailToken.create).mockResolvedValue(createEmailToken());
    vi.mocked(sendMail).mockResolvedValue(undefined);
  });

  it('does nothing for an unknown email', async () => {
    vi.mocked(prisma.user.findFirst).mockResolvedValue(null);

    await requestPasswordReset('missing@example.com');

    expect(prisma.emailToken.findFirst).not.toHaveBeenCalled();
    expect(prisma.emailToken.create).not.toHaveBeenCalled();
    expect(sendMail).not.toHaveBeenCalled();
  });

  it('stores a hashed one-time token and sends the reset link', async () => {
    vi.mocked(prisma.user.findFirst).mockResolvedValue(createUser());
    vi.mocked(prisma.emailToken.findFirst).mockResolvedValue(null);
    vi.mocked(prisma.emailToken.count).mockResolvedValue(0);

    await requestPasswordReset('test@example.com');

    expect(prisma.user.findFirst).toHaveBeenCalledWith({
      where: { email: { equals: 'test@example.com', mode: 'insensitive' } },
    });
    expect(prisma.emailToken.updateMany).toHaveBeenCalledWith({
      where: { userId: 'user-1', type: 'RESET_PASSWORD', usedAt: null },
      data: { usedAt: expect.any(Date) as unknown as Date },
    });

    const createCall = vi.mocked(prisma.emailToken.create).mock.calls[0][0];
    expect(createCall.data.userId).toBe('user-1');
    expect(createCall.data.type).toBe('RESET_PASSWORD');
    expect(createCall.data.tokenHash).toMatch(/^[a-f0-9]{64}$/);
    expect(createCall.data.expiresAt.getTime()).toBeGreaterThan(Date.now() + PASSWORD_RESET_TOKEN_TTL_MS - 60_000);

    const mail = vi.mocked(sendMail).mock.calls[0][0];
    expect(mail.to).toBe('test@example.com');
    const token = extractToken(mail.html);
    expect(sha256(token)).toBe(createCall.data.tokenHash);
  });

  it('silently skips sending during the request cooldown', async () => {
    vi.mocked(prisma.user.findFirst).mockResolvedValue(createUser());
    vi.mocked(prisma.emailToken.findFirst).mockResolvedValue(
      createEmailToken({ createdAt: new Date(Date.now() - PASSWORD_RESET_REQUEST_COOLDOWN_MS / 2) }),
    );

    await requestPasswordReset('test@example.com');

    expect(prisma.emailToken.count).not.toHaveBeenCalled();
    expect(prisma.emailToken.create).not.toHaveBeenCalled();
    expect(sendMail).not.toHaveBeenCalled();
  });

  it('silently skips sending after the hourly request limit', async () => {
    vi.mocked(prisma.user.findFirst).mockResolvedValue(createUser());
    vi.mocked(prisma.emailToken.findFirst).mockResolvedValue(null);
    vi.mocked(prisma.emailToken.count).mockResolvedValue(PASSWORD_RESET_MAX_REQUESTS_PER_WINDOW);

    await requestPasswordReset('test@example.com');

    expect(prisma.emailToken.create).not.toHaveBeenCalled();
    expect(sendMail).not.toHaveBeenCalled();
  });

  it('logs mail failures without revealing whether the account exists', async () => {
    vi.mocked(prisma.user.findFirst).mockResolvedValue(createUser());
    vi.mocked(prisma.emailToken.findFirst).mockResolvedValue(null);
    vi.mocked(prisma.emailToken.count).mockResolvedValue(0);
    vi.mocked(sendMail).mockRejectedValue(new Error('mail outage'));

    await expect(requestPasswordReset('test@example.com')).resolves.toBeUndefined();
    expect(logger.error).toHaveBeenCalledWith('Failed to send password reset email', {
      userId: 'user-1',
      error: 'mail outage',
    });
  });
});

describe('resetPassword', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(hash).mockResolvedValue('new-password-hash');
    vi.mocked(prisma.$transaction).mockImplementation(async (callback) => {
      if (typeof callback !== 'function') {
        throw new Error('Expected interactive transaction');
      }
      return callback(prisma as never);
    });
    vi.mocked(prisma.emailToken.updateMany).mockResolvedValue({ count: 1 });
    vi.mocked(prisma.user.update).mockResolvedValue(createUser());
    vi.mocked(prisma.session.deleteMany).mockResolvedValue({ count: 2 });
  });

  it('sets the new password, consumes the token and invalidates all sessions', async () => {
    vi.mocked(prisma.emailToken.findUnique).mockResolvedValue(createEmailToken());

    await resetPassword('valid-token', 'NewPassword123!');

    expect(prisma.emailToken.findUnique).toHaveBeenCalledWith({
      where: { tokenHash: sha256('valid-token') },
    });
    expect(hash).toHaveBeenCalledWith('NewPassword123!', { algorithm: 'Argon2id' });
    expect(prisma.emailToken.updateMany).toHaveBeenNthCalledWith(1, {
      where: { id: 'token-1', usedAt: null },
      data: { usedAt: expect.any(Date) as unknown as Date },
    });
    expect(prisma.user.update).toHaveBeenCalledWith({
      where: { id: 'user-1' },
      data: { passwordHash: 'new-password-hash' },
    });
    expect(prisma.session.deleteMany).toHaveBeenCalledWith({ where: { userId: 'user-1' } });
    expect(prisma.emailToken.updateMany).toHaveBeenNthCalledWith(2, {
      where: { userId: 'user-1', type: 'RESET_PASSWORD', usedAt: null },
      data: { usedAt: expect.any(Date) as unknown as Date },
    });
  });

  it('rejects an unknown token', async () => {
    vi.mocked(prisma.emailToken.findUnique).mockResolvedValue(null);

    await expect(resetPassword('unknown', 'NewPassword123!')).rejects.toThrow(
      'Invalid or expired password reset token',
    );
    expect(hash).not.toHaveBeenCalled();
  });

  it('rejects a token of a different type', async () => {
    vi.mocked(prisma.emailToken.findUnique).mockResolvedValue(createEmailToken({ type: 'VERIFY_EMAIL' }));

    await expect(resetPassword('token', 'NewPassword123!')).rejects.toThrow('Invalid or expired password reset token');
  });

  it('rejects an already used token', async () => {
    vi.mocked(prisma.emailToken.findUnique).mockResolvedValue(createEmailToken({ usedAt: new Date() }));

    await expect(resetPassword('token', 'NewPassword123!')).rejects.toThrow('Invalid or expired password reset token');
  });

  it('rejects an expired token', async () => {
    vi.mocked(prisma.emailToken.findUnique).mockResolvedValue(
      createEmailToken({ expiresAt: new Date(Date.now() - 1000) }),
    );

    await expect(resetPassword('token', 'NewPassword123!')).rejects.toThrow('Invalid or expired password reset token');
  });

  it('rejects when the token was consumed concurrently', async () => {
    vi.mocked(prisma.emailToken.findUnique).mockResolvedValue(createEmailToken());
    vi.mocked(prisma.emailToken.updateMany).mockResolvedValue({ count: 0 });

    await expect(resetPassword('token', 'NewPassword123!')).rejects.toThrow('Invalid or expired password reset token');
    expect(prisma.user.update).not.toHaveBeenCalled();
    expect(prisma.session.deleteMany).not.toHaveBeenCalled();
  });
});
