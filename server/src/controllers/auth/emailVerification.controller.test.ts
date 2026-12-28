import type { Request, Response } from 'express';

import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../services/auth/emailVerification.service.js', () => ({
  verifyEmail: vi.fn(),
  resendVerificationEmail: vi.fn(),
}));

import { resendVerificationEmail, verifyEmail } from '../../services/auth/emailVerification.service.js';
import { resendVerificationController, verifyEmailController } from './emailVerification.controller.js';

const createResponse = (): Response =>
  ({
    status: vi.fn().mockReturnThis(),
    json: vi.fn(),
  }) as unknown as Response;

describe('verifyEmailController', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('rejects invalid input', async () => {
    const req = { body: {} } as Request;

    await expect(verifyEmailController(req, createResponse())).rejects.toThrow(/token/);
    expect(verifyEmail).not.toHaveBeenCalled();
  });

  it('verifies the email with the provided token', async () => {
    const req = { body: { token: ' valid-token ' } } as Request;
    const res = createResponse();

    vi.mocked(verifyEmail).mockResolvedValue(undefined);

    await verifyEmailController(req, res);

    expect(verifyEmail).toHaveBeenCalledWith('valid-token');
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({
      success: true,
      data: { message: 'Email verified successfully' },
    });
  });

  it('propagates service errors', async () => {
    const req = { body: { token: 'bad-token' } } as Request;
    vi.mocked(verifyEmail).mockRejectedValue(new Error('Invalid or expired verification token'));

    await expect(verifyEmailController(req, createResponse())).rejects.toThrow('Invalid or expired verification token');
  });
});

describe('resendVerificationController', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('rejects unauthenticated requests', async () => {
    const req = { userId: undefined } as unknown as Request;

    await expect(resendVerificationController(req, createResponse())).rejects.toThrow('Unauthorized');
    expect(resendVerificationEmail).not.toHaveBeenCalled();
  });

  it('sends a verification email for the current user', async () => {
    const req = { userId: 'user-1' } as unknown as Request;
    const res = createResponse();

    vi.mocked(resendVerificationEmail).mockResolvedValue(undefined);

    await resendVerificationController(req, res);

    expect(resendVerificationEmail).toHaveBeenCalledWith('user-1');
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({
      success: true,
      data: { message: 'Verification email sent' },
    });
  });

  it('propagates service errors', async () => {
    const req = { userId: 'user-1' } as unknown as Request;
    vi.mocked(resendVerificationEmail).mockRejectedValue(new Error('Email is already verified'));

    await expect(resendVerificationController(req, createResponse())).rejects.toThrow('Email is already verified');
  });
});
