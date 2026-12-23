import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../prisma.js', () => ({
  prisma: {
    user: {
      findFirst: vi.fn(),
      findUnique: vi.fn(),
    },
    session: {
      create: vi.fn(),
      findFirst: vi.fn(),
      delete: vi.fn(),
      deleteMany: vi.fn(),
    },
  },
}));

vi.mock('@node-rs/argon2', () => ({
  verify: vi.fn(),
  Algorithm: { Argon2id: 'Argon2id' },
}));

import { verify } from '@node-rs/argon2';

import { prisma } from '../../prisma.js';
import { getUserById, login, logout, logoutAll, refresh } from './auth.service.js';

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

const createSession = () => ({
  id: 'session-1',
  userId: 'user-1',
  refreshTokenHash: 'dummy-hash',
  expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
  createdAt: new Date(),
});

describe('login', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns tokens and user on valid credentials', async () => {
    vi.mocked(prisma.user.findFirst).mockResolvedValue(createUser());
    vi.mocked(verify).mockResolvedValue(true);
    vi.mocked(prisma.session.create).mockResolvedValue(createSession());

    const result = await login({ email: 'test@example.com', password: 'Password123!' });

    expect(result.user).toEqual({
      id: 'user-1',
      email: 'test@example.com',
      displayName: 'Test User',
      emailVerified: false,
    });
    expect(result.tokens.accessToken).toBeTypeOf('string');
    expect(result.tokens.refreshToken).toBeTypeOf('string');
  });

  it('rejects non-existent email to prevent enumeration', async () => {
    vi.mocked(prisma.user.findFirst).mockResolvedValue(null);
    vi.mocked(verify).mockResolvedValue(false);

    await expect(login({ email: 'missing@example.com', password: 'Password123!' })).rejects.toThrow(
      'Invalid email or password',
    );
    expect(verify).toHaveBeenCalledWith(expect.stringContaining('$argon2id$'), 'Password123!', {
      algorithm: 'Argon2id',
    });
    expect(prisma.session.create).not.toHaveBeenCalled();
  });

  it('rejects invalid password', async () => {
    vi.mocked(prisma.user.findFirst).mockResolvedValue(createUser());
    vi.mocked(verify).mockResolvedValue(false);

    await expect(login({ email: 'test@example.com', password: 'wrong' })).rejects.toThrow('Invalid email or password');
  });
});

describe('logout', () => {
  it('deletes the session by refresh token hash', async () => {
    vi.mocked(prisma.session.deleteMany).mockResolvedValue({ count: 1 });

    await logout('refresh-token');

    expect(prisma.session.deleteMany).toHaveBeenCalledWith({
      where: { refreshTokenHash: expect.any(String) as unknown as string },
    });
  });
});

describe('logoutAll', () => {
  it('deletes all user sessions', async () => {
    vi.mocked(prisma.session.deleteMany).mockResolvedValue({ count: 3 });

    await logoutAll('user-1');

    expect(prisma.session.deleteMany).toHaveBeenCalledWith({ where: { userId: 'user-1' } });
  });
});

describe('refresh', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('rotates refresh token and returns a new pair', async () => {
    vi.mocked(prisma.session.findFirst).mockResolvedValue(createSession());
    vi.mocked(prisma.session.delete).mockResolvedValue(createSession());
    vi.mocked(prisma.session.create).mockResolvedValue(createSession());

    const tokens = await refresh('refresh-token');

    expect(prisma.session.delete).toHaveBeenCalledWith({ where: { id: 'session-1' } });
    expect(tokens.accessToken).toBeTypeOf('string');
    expect(tokens.refreshToken).toBeTypeOf('string');
  });

  it('rejects an unknown refresh token', async () => {
    vi.mocked(prisma.session.findFirst).mockResolvedValue(null);

    await expect(refresh('invalid-token')).rejects.toThrow('Invalid or expired refresh token');
  });

  it('rejects an expired refresh token', async () => {
    vi.mocked(prisma.session.findFirst).mockResolvedValue({
      ...createSession(),
      expiresAt: new Date(Date.now() - 1000),
    });

    await expect(refresh('expired-token')).rejects.toThrow('Invalid or expired refresh token');
  });
});

describe('getUserById', () => {
  it('returns a user dto', async () => {
    vi.mocked(prisma.user.findUnique).mockResolvedValue(createUser());

    const user = await getUserById('user-1');

    expect(user).toEqual({
      id: 'user-1',
      email: 'test@example.com',
      displayName: 'Test User',
      emailVerified: false,
    });
  });

  it('maps verified email status', async () => {
    vi.mocked(prisma.user.findUnique).mockResolvedValue(createUser({ emailVerifiedAt: new Date() }));

    const user = await getUserById('user-1');

    expect(user.emailVerified).toBe(true);
  });

  it('throws 404 for missing user', async () => {
    vi.mocked(prisma.user.findUnique).mockResolvedValue(null);

    await expect(getUserById('missing')).rejects.toThrow('User not found');
  });
});
