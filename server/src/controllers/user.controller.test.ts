import type { Request, Response } from 'express';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../prisma.js', () => ({
  prisma: {
    user: {
      create: vi.fn(),
    },
  },
}));

vi.mock('@node-rs/argon2', () => ({
  hash: vi.fn().mockResolvedValue('hashed-password'),
  Algorithm: { Argon2id: 'Argon2id' },
}));

import { hash } from '@node-rs/argon2';

import { prisma } from '../prisma.js';
import { registerController } from './user.controller.js';

const createResponse = (): Response =>
  ({
    status: vi.fn().mockReturnThis(),
    json: vi.fn(),
  }) as unknown as Response;

describe('registerController', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('rejects missing fields', async () => {
    const req = { body: { email: 'test@example.com' } } as Request;

    await expect(registerController(req, createResponse())).rejects.toThrow(/password/);
  });

  it('rejects an invalid email', async () => {
    const req = {
      body: {
        email: 'not-an-email',
        password: 'password123',
        displayName: 'Test',
      },
    } as Request;

    await expect(registerController(req, createResponse())).rejects.toThrow(/email/);
  });

  it('rejects a short password', async () => {
    const req = {
      body: {
        email: 'test@example.com',
        password: 'short',
        displayName: 'Test',
      },
    } as Request;

    await expect(registerController(req, createResponse())).rejects.toThrow(/password/);
  });

  it('registers a user with a hashed password', async () => {
    const req = {
      body: {
        email: ' Test@Example.COM ',
        password: 'password123',
        displayName: ' Test User ',
      },
    } as Request;
    const res = createResponse();

    vi.mocked(prisma.user.create).mockResolvedValue({
      id: 'user-1',
      email: 'test@example.com',
      displayName: 'Test User',
      wins: 0,
      losses: 0,
    });

    await registerController(req, res);

    expect(hash).toHaveBeenCalledWith('password123', { algorithm: 'Argon2id' });
    expect(prisma.user.create).toHaveBeenCalledWith({
      data: {
        email: 'test@example.com',
        passwordHash: 'hashed-password',
        displayName: 'Test User',
      },
    });
    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith({
      success: true,
      data: {
        id: 'user-1',
        email: 'test@example.com',
        displayName: 'Test User',
        wins: 0,
        losses: 0,
      },
    });
  });

  it('returns 409 when the email or display name is already taken', async () => {
    const req = {
      body: {
        email: 'dup@example.com',
        password: 'password123',
        displayName: 'Dup',
      },
    } as Request;

    const conflictError = Object.assign(new Error('Unique constraint'), {
      code: 'P2002',
    });
    vi.mocked(prisma.user.create).mockRejectedValue(conflictError);

    await expect(registerController(req, createResponse())).rejects.toThrow(
      'User with this email or display name already exists',
    );
  });

  it('re-throws unexpected database errors', async () => {
    const req = {
      body: {
        email: 'test@example.com',
        password: 'password123',
        displayName: 'Test',
      },
    } as Request;

    const dbError = new Error('connection lost');
    vi.mocked(prisma.user.create).mockRejectedValue(dbError);

    await expect(registerController(req, createResponse())).rejects.toThrow('connection lost');
  });
});
