import type { Request, Response } from 'express';

import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../services/auth.service.js', () => ({
  login: vi.fn(),
  logout: vi.fn(),
  refresh: vi.fn(),
  getUserById: vi.fn(),
}));

import { getUserById, login, logout, refresh } from '../services/auth.service.js';
import { loginController, logoutController, meController, refreshController } from './auth.controller.js';

const createResponse = (): Response =>
  ({
    status: vi.fn().mockReturnThis(),
    json: vi.fn(),
  }) as unknown as Response;

describe('auth controllers', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('loginController', () => {
    it('rejects invalid input', async () => {
      const req = { body: { email: 'not-an-email', password: '' } } as Request;

      await expect(loginController(req, createResponse())).rejects.toThrow(/email/);
    });

    it('returns tokens and user on login', async () => {
      const req = { body: { email: 'test@example.com', password: 'Password123!' } } as Request;
      const res = createResponse();

      vi.mocked(login).mockResolvedValue({
        user: {
          id: 'user-1',
          email: 'test@example.com',
          displayName: 'Test',
          emailVerified: false,
          wins: 0,
          losses: 0,
        },
        tokens: { accessToken: 'access', refreshToken: 'refresh' },
      });

      await loginController(req, res);

      expect(login).toHaveBeenCalledWith({ email: 'test@example.com', password: 'Password123!' });
      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith({
        success: true,
        data: {
          user: {
            id: 'user-1',
            email: 'test@example.com',
            displayName: 'Test',
            emailVerified: false,
            wins: 0,
            losses: 0,
          },
          tokens: { accessToken: 'access', refreshToken: 'refresh' },
        },
      });
    });
  });

  describe('logoutController', () => {
    it('rejects invalid input', async () => {
      const req = { body: {} } as Request;

      await expect(logoutController(req, createResponse())).rejects.toThrow(/refreshToken/);
    });

    it('logs out with a refresh token', async () => {
      const req = { body: { refreshToken: 'refresh' } } as Request;
      const res = createResponse();

      vi.mocked(logout).mockResolvedValue(undefined);

      await logoutController(req, res);

      expect(logout).toHaveBeenCalledWith('refresh');
      expect(res.status).toHaveBeenCalledWith(200);
    });
  });

  describe('refreshController', () => {
    it('rejects invalid input', async () => {
      const req = { body: {} } as Request;

      await expect(refreshController(req, createResponse())).rejects.toThrow(/refreshToken/);
    });

    it('returns a new token pair', async () => {
      const req = { body: { refreshToken: 'refresh' } } as Request;
      const res = createResponse();

      vi.mocked(refresh).mockResolvedValue({ accessToken: 'new-access', refreshToken: 'new-refresh' });

      await refreshController(req, res);

      expect(refresh).toHaveBeenCalledWith('refresh');
      expect(res.json).toHaveBeenCalledWith({
        success: true,
        data: { accessToken: 'new-access', refreshToken: 'new-refresh' },
      });
    });
  });

  describe('meController', () => {
    it('returns the current user', async () => {
      const req = { userId: 'user-1' } as unknown as Request;
      const res = createResponse();

      vi.mocked(getUserById).mockResolvedValue({
        id: 'user-1',
        email: 'test@example.com',
        displayName: 'Test',
        emailVerified: false,
        wins: 0,
        losses: 0,
      });

      await meController(req, res);

      expect(getUserById).toHaveBeenCalledWith('user-1');
      expect(res.json).toHaveBeenCalledWith({
        success: true,
        data: {
          id: 'user-1',
          email: 'test@example.com',
          displayName: 'Test',
          emailVerified: false,
          wins: 0,
          losses: 0,
        },
      });
    });

    it('rejects unauthenticated requests', async () => {
      const req = { userId: undefined } as unknown as Request;

      await expect(meController(req, createResponse())).rejects.toThrow('Unauthorized');
    });
  });
});
