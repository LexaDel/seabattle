import type { Request, Response } from 'express';

import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../services/user.service.js', () => ({
  registerUser: vi.fn(),
}));

import { registerUser } from '../services/user.service.js';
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

  it('registers a user and returns a dto', async () => {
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
      wins: 0,
      losses: 0,
    });

    await registerController(req, res);

    expect(registerUser).toHaveBeenCalledWith({
      email: 'test@example.com',
      password: 'Password123!',
      displayName: 'Test User',
    });
    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith({
      success: true,
      data: {
        id: 'user-1',
        email: 'test@example.com',
        displayName: 'Test User',
        emailVerified: false,
        wins: 0,
        losses: 0,
      },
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
