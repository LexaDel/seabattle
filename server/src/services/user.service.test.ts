import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../prisma.js', () => ({
  prisma: {
    user: {
      findFirst: vi.fn(),
      create: vi.fn(),
    },
  },
}));

vi.mock('@node-rs/argon2', () => ({
  hash: vi.fn().mockResolvedValue('hashed-password'),
  Algorithm: { Argon2id: 'Argon2id' },
}));

vi.mock('./emailVerification.service.js', () => ({
  sendVerificationEmail: vi.fn(),
}));

import { hash } from '@node-rs/argon2';

import { logger } from '../logger.js';
import { prisma } from '../prisma.js';
import { sendVerificationEmail } from './emailVerification.service.js';
import { registerUser } from './user.service.js';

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

describe('registerUser', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(sendVerificationEmail).mockResolvedValue(undefined);
  });

  it('creates a user when email and display name are available', async () => {
    vi.mocked(prisma.user.findFirst).mockResolvedValue(null);
    vi.mocked(prisma.user.create).mockResolvedValue(createUser());

    const result = await registerUser({
      email: 'test@example.com',
      password: 'Password123!',
      displayName: 'Test User',
    });

    expect(hash).toHaveBeenCalledWith('Password123!', { algorithm: 'Argon2id' });
    expect(prisma.user.create).toHaveBeenCalledWith({
      data: {
        email: 'test@example.com',
        passwordHash: 'hashed-password',
        displayName: 'Test User',
      },
    });
    expect(sendVerificationEmail).toHaveBeenCalledWith({
      id: 'user-1',
      email: 'test@example.com',
    });
    expect(result).toEqual({
      id: 'user-1',
      email: 'test@example.com',
      displayName: 'Test User',
      emailVerified: false,
      wins: 0,
      losses: 0,
    });
  });

  it('still registers the user when sending the verification email fails', async () => {
    vi.mocked(prisma.user.findFirst).mockResolvedValue(null);
    vi.mocked(prisma.user.create).mockResolvedValue(createUser());
    vi.mocked(sendVerificationEmail).mockRejectedValue(new Error('mail outage'));
    const loggerError = vi.spyOn(logger, 'error').mockImplementation(() => undefined);

    const result = await registerUser({
      email: 'test@example.com',
      password: 'Password123!',
      displayName: 'Test User',
    });

    expect(result.id).toBe('user-1');
    expect(loggerError).toHaveBeenCalledWith('Failed to send verification email', {
      userId: 'user-1',
      error: 'mail outage',
    });
  });

  it('throws a 409 error when the email is already taken', async () => {
    vi.mocked(prisma.user.findFirst).mockResolvedValue(createUser({ email: 'TEST@EXAMPLE.COM' }));

    await expect(
      registerUser({
        email: 'test@example.com',
        password: 'Password123!',
        displayName: 'Another Name',
      }),
    ).rejects.toThrow('User with this email already exists');

    expect(prisma.user.create).not.toHaveBeenCalled();
  });

  it('throws a 409 error when the display name is already taken', async () => {
    vi.mocked(prisma.user.findFirst)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(createUser({ displayName: 'TEST USER' }));

    await expect(
      registerUser({
        email: 'new@example.com',
        password: 'Password123!',
        displayName: 'Test User',
      }),
    ).rejects.toThrow('Display name is already taken');

    expect(prisma.user.create).not.toHaveBeenCalled();
  });

  it('throws a 409 error on a concurrent unique constraint violation', async () => {
    vi.mocked(prisma.user.findFirst).mockResolvedValue(null);

    const conflictError = Object.assign(new Error('Unique constraint'), {
      code: 'P2002',
    });
    vi.mocked(prisma.user.create).mockRejectedValue(conflictError);

    await expect(
      registerUser({
        email: 'test@example.com',
        password: 'Password123!',
        displayName: 'Test User',
      }),
    ).rejects.toThrow('User with this email or display name already exists');
  });

  it('re-throws unexpected database errors', async () => {
    vi.mocked(prisma.user.findFirst).mockResolvedValue(null);

    const dbError = new Error('connection lost');
    vi.mocked(prisma.user.create).mockRejectedValue(dbError);

    await expect(
      registerUser({
        email: 'test@example.com',
        password: 'Password123!',
        displayName: 'Test User',
      }),
    ).rejects.toThrow('connection lost');
  });
});
