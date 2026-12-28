import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../prisma.js', () => ({
  prisma: {
    user: {
      findFirst: vi.fn(),
      findUnique: vi.fn(),
      create: vi.fn(),
    },
    $queryRaw: vi.fn(),
  },
}));

vi.mock('@node-rs/argon2', () => ({
  hash: vi.fn().mockResolvedValue('hashed-password'),
  Algorithm: { Argon2id: 'Argon2id' },
}));

vi.mock('../auth/emailVerification.service.js', () => ({
  sendVerificationEmail: vi.fn(),
}));

import { hash } from '@node-rs/argon2';

import { logger } from '../../logger.js';
import { prisma } from '../../prisma.js';
import { sendVerificationEmail } from '../auth/emailVerification.service.js';
import { getUserPresenceMode, getUserStatsById, isEmailVerified, registerUser } from './user.service.js';

describe('getUserPresenceMode', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns stored presenceMode and defaults to AUTO when user is missing', async () => {
    vi.mocked(prisma.user.findUnique).mockResolvedValueOnce({ presenceMode: 'INVISIBLE' } as never);
    await expect(getUserPresenceMode('user-1')).resolves.toBe('INVISIBLE');

    vi.mocked(prisma.user.findUnique).mockResolvedValueOnce({ presenceMode: 'AUTO' } as never);
    await expect(getUserPresenceMode('user-1')).resolves.toBe('AUTO');

    vi.mocked(prisma.user.findUnique).mockResolvedValueOnce(null);
    await expect(getUserPresenceMode('missing')).resolves.toBe('AUTO');
    expect(prisma.user.findUnique).toHaveBeenLastCalledWith({
      where: { id: 'missing' },
      select: { presenceMode: true },
    });
  });
});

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
    vi.mocked(prisma.$queryRaw).mockResolvedValue([]);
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

    expect(result?.id).toBe('user-1');
    expect(loggerError).toHaveBeenCalledWith('Failed to send verification email', {
      userId: 'user-1',
      error: 'mail outage',
    });
  });

  it('returns null when the email is already taken without revealing it', async () => {
    vi.mocked(prisma.user.findFirst).mockResolvedValue(createUser({ email: 'TEST@EXAMPLE.COM' }));

    await expect(
      registerUser({
        email: 'test@example.com',
        password: 'Password123!',
        displayName: 'Another Name',
      }),
    ).resolves.toBeNull();

    expect(prisma.user.create).not.toHaveBeenCalled();
    expect(sendVerificationEmail).not.toHaveBeenCalled();
  });

  it('returns null when the display name is already taken without revealing it', async () => {
    vi.mocked(prisma.user.findFirst).mockResolvedValue(null);
    vi.mocked(prisma.$queryRaw).mockResolvedValue([{ id: 'user-2' }]);

    await expect(
      registerUser({
        email: 'new@example.com',
        password: 'Password123!',
        displayName: 'Test User',
      }),
    ).resolves.toBeNull();

    expect(prisma.user.create).not.toHaveBeenCalled();
    expect(sendVerificationEmail).not.toHaveBeenCalled();
  });

  it('returns null on a concurrent unique constraint violation', async () => {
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
    ).resolves.toBeNull();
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

describe('isEmailVerified', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns true when the email is verified', async () => {
    vi.mocked(prisma.user.findUnique).mockResolvedValue(createUser({ emailVerifiedAt: new Date() }));

    await expect(isEmailVerified('user-1')).resolves.toBe(true);
    expect(prisma.user.findUnique).toHaveBeenCalledWith({
      where: { id: 'user-1' },
      select: { emailVerifiedAt: true },
    });
  });

  it('returns false when the email is not verified', async () => {
    vi.mocked(prisma.user.findUnique).mockResolvedValue(createUser());

    await expect(isEmailVerified('user-1')).resolves.toBe(false);
  });

  it('returns false when the user does not exist', async () => {
    vi.mocked(prisma.user.findUnique).mockResolvedValue(null);

    await expect(isEmailVerified('missing')).resolves.toBe(false);
  });
});

describe('getUserStatsById', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns wins and losses', async () => {
    vi.mocked(prisma.user.findUnique).mockResolvedValue(createUser({ wins: 5, losses: 2 }));

    await expect(getUserStatsById('user-1')).resolves.toEqual({ wins: 5, losses: 2 });
    expect(prisma.user.findUnique).toHaveBeenCalledWith({
      where: { id: 'user-1' },
      select: { wins: true, losses: true },
    });
  });

  it('throws 404 when the user does not exist', async () => {
    vi.mocked(prisma.user.findUnique).mockResolvedValue(null);

    await expect(getUserStatsById('missing')).rejects.toThrow('User not found');
  });
});
