import type { Request, Response } from 'express';

import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../services/user/user.service.js', () => ({
  registerUser: vi.fn(),
  getUserStatsById: vi.fn(),
}));

import { getUserStatsById, registerUser } from '../../services/user/user.service.js';
import { registerController, statsController } from './user.controller.js';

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
        password: 'Password123!',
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

  it('rejects a password without complexity requirements', async () => {
    const req = {
      body: {
        email: 'test@example.com',
        password: 'password123',
        displayName: 'Test',
      },
    } as Request;

    await expect(registerController(req, createResponse())).rejects.toThrow(/uppercase.*lowercase.*digit.*special/i);
  });

  it('rejects a display name that is too short', async () => {
    const req = {
      body: {
        email: 'test@example.com',
        password: 'Password123!',
        displayName: 'ab',
      },
    } as Request;

    await expect(registerController(req, createResponse())).rejects.toThrow(/displayName/);
  });

  it('rejects a display name with invalid characters', async () => {
    const req = {
      body: {
        email: 'test@example.com',
        password: 'Password123!',
        displayName: 'Test@User',
      },
    } as Request;

    await expect(registerController(req, createResponse())).rejects.toThrow(/displayName/);
  });

  it('rejects a display name starting with a separator', async () => {
    const req = {
      body: {
        email: 'test@example.com',
        password: 'Password123!',
        displayName: '-TestUser',
      },
    } as Request;

    await expect(registerController(req, createResponse())).rejects.toThrow(/displayName/);
  });

  it('accepts registration and returns a generic response', async () => {
    const req = {
      body: {
        email: ' Test@Example.COM ',
        password: 'Password123!',
        displayName: ' Test User ',
      },
    } as Request;
    const res = createResponse();

    vi.mocked(registerUser).mockResolvedValue({
      id: 'user-1',
      email: 'test@example.com',
      displayName: 'Test User',
      emailVerified: false,
    });

    await registerController(req, res);

    expect(registerUser).toHaveBeenCalledWith({
      email: 'test@example.com',
      password: 'Password123!',
      displayName: 'Test User',
    });
    expect(res.status).toHaveBeenCalledWith(202);
    expect(res.json).toHaveBeenCalledWith({
      success: true,
      data: { message: 'If registration is possible, a verification email will be sent' },
    });
  });

  it('returns the same response when the account cannot be created', async () => {
    const req = {
      body: {
        email: 'existing@example.com',
        password: 'Password123!',
        displayName: 'Test User',
      },
    } as Request;
    const res = createResponse();

    vi.mocked(registerUser).mockResolvedValue(null);

    await registerController(req, res);

    expect(res.status).toHaveBeenCalledWith(202);
    expect(res.json).toHaveBeenCalledWith({
      success: true,
      data: { message: 'If registration is possible, a verification email will be sent' },
    });
  });

  it('propagates service errors', async () => {
    const req = {
      body: {
        email: 'test@example.com',
        password: 'Password123!',
        displayName: 'Test',
      },
    } as Request;

    const serviceError = new Error('connection lost');
    vi.mocked(registerUser).mockRejectedValue(serviceError);

    await expect(registerController(req, createResponse())).rejects.toThrow('connection lost');
  });
});

describe('statsController', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('rejects unauthenticated requests', async () => {
    const req = { userId: undefined } as unknown as Request;

    await expect(statsController(req, createResponse())).rejects.toThrow('Unauthorized');
    expect(getUserStatsById).not.toHaveBeenCalled();
  });

  it('returns statistics for the current user', async () => {
    const req = { userId: 'user-1' } as unknown as Request;
    const res = createResponse();

    vi.mocked(getUserStatsById).mockResolvedValue({ wins: 7, losses: 3 });

    await statsController(req, res);

    expect(getUserStatsById).toHaveBeenCalledWith('user-1');
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({
      success: true,
      data: { wins: 7, losses: 3 },
    });
  });

  it('propagates service errors', async () => {
    const req = { userId: 'missing' } as unknown as Request;
    vi.mocked(getUserStatsById).mockRejectedValue(new Error('User not found'));

    await expect(statsController(req, createResponse())).rejects.toThrow('User not found');
  });
});
