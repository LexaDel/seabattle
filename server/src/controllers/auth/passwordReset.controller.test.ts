import type { Request, Response } from 'express';

import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../services/auth/passwordReset.service.js', () => ({
  requestPasswordReset: vi.fn(),
  resetPassword: vi.fn(),
}));

import { requestPasswordReset, resetPassword } from '../../services/auth/passwordReset.service.js';
import { forgotPasswordController, resetPasswordController } from './passwordReset.controller.js';

const createResponse = (): Response =>
  ({
    status: vi.fn().mockReturnThis(),
    json: vi.fn(),
  }) as unknown as Response;

describe('forgotPasswordController', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('rejects an invalid email', async () => {
    const req = { body: { email: 'not-an-email' } } as Request;

    await expect(forgotPasswordController(req, createResponse())).rejects.toThrow(/email/);
    expect(requestPasswordReset).not.toHaveBeenCalled();
  });

  it('returns a generic response for any account lookup result', async () => {
    const req = { body: { email: ' Test@Example.COM ' } } as Request;
    const res = createResponse();

    vi.mocked(requestPasswordReset).mockResolvedValue(undefined);

    await forgotPasswordController(req, res);

    expect(requestPasswordReset).toHaveBeenCalledWith('test@example.com');
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({
      success: true,
      data: { message: 'If an account with this email exists, a password reset link has been sent' },
    });
  });

  it('propagates unexpected service errors', async () => {
    const req = { body: { email: 'test@example.com' } } as Request;
    vi.mocked(requestPasswordReset).mockRejectedValue(new Error('database unavailable'));

    await expect(forgotPasswordController(req, createResponse())).rejects.toThrow('database unavailable');
  });
});

describe('resetPasswordController', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('rejects missing fields', async () => {
    const req = { body: {} } as Request;

    await expect(resetPasswordController(req, createResponse())).rejects.toThrow(/token/);
    expect(resetPassword).not.toHaveBeenCalled();
  });

  it('rejects a password without complexity requirements', async () => {
    const req = { body: { token: 'token', password: 'password123' } } as Request;

    await expect(resetPasswordController(req, createResponse())).rejects.toThrow(
      /uppercase.*lowercase.*digit.*special/i,
    );
    expect(resetPassword).not.toHaveBeenCalled();
  });

  it('resets the password with a valid token and password', async () => {
    const req = { body: { token: ' valid-token ', password: 'NewPassword123!' } } as Request;
    const res = createResponse();

    vi.mocked(resetPassword).mockResolvedValue(undefined);

    await resetPasswordController(req, res);

    expect(resetPassword).toHaveBeenCalledWith('valid-token', 'NewPassword123!');
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({
      success: true,
      data: { message: 'Password has been reset successfully' },
    });
  });

  it('propagates service errors', async () => {
    const req = { body: { token: 'bad-token', password: 'NewPassword123!' } } as Request;
    vi.mocked(resetPassword).mockRejectedValue(new Error('Invalid or expired password reset token'));

    await expect(resetPasswordController(req, createResponse())).rejects.toThrow(
      'Invalid or expired password reset token',
    );
  });
});
