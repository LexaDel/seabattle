import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mockEnv = vi.hoisted(() => ({
  MAIL_PROVIDER: 'console' as 'console' | 'smtp' | 'resend',
  MAIL_FROM: 'Seabattle <no-reply@test.com>',
  MAIL_SMTP_URL: 'smtp://localhost:1025',
  MAIL_API_KEY: undefined as string | undefined,
}));

const nodemailerMock = vi.hoisted(() => ({
  createTransport: vi.fn(),
  sendMail: vi.fn(),
  close: vi.fn(),
}));

vi.mock('nodemailer', () => ({
  default: { createTransport: nodemailerMock.createTransport },
}));

vi.mock('../../config/env.js', () => ({ env: mockEnv }));

vi.mock('../../logger.js', () => ({
  logger: {
    debug: vi.fn(),
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  },
}));

import { logger } from '../../logger.js';
import { sendMail } from './mail.service.js';

const message = {
  to: 'user@example.com',
  subject: 'Subject',
  text: 'Text',
  html: '<p>Text</p>',
};

describe('sendMail', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockEnv.MAIL_PROVIDER = 'console';
    mockEnv.MAIL_API_KEY = undefined;
    nodemailerMock.createTransport.mockReturnValue({
      sendMail: nodemailerMock.sendMail,
      close: nodemailerMock.close,
    });
    nodemailerMock.sendMail.mockResolvedValue({});
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('logs the message with the console transport', async () => {
    await sendMail(message);

    expect(logger.info).toHaveBeenCalledWith('Email sent (console transport)', {
      to: message.to,
      subject: message.subject,
      text: message.text,
    });
  });

  describe('smtp transport', () => {
    beforeEach(() => {
      mockEnv.MAIL_PROVIDER = 'smtp';
    });

    it('sends the message through the configured SMTP server', async () => {
      await sendMail(message);

      expect(nodemailerMock.createTransport).toHaveBeenCalledWith('smtp://localhost:1025');
      expect(nodemailerMock.sendMail).toHaveBeenCalledWith({
        from: mockEnv.MAIL_FROM,
        to: message.to,
        subject: message.subject,
        text: message.text,
        html: message.html,
      });
      expect(nodemailerMock.close).toHaveBeenCalledTimes(1);
    });

    it('closes the SMTP transport after a failure', async () => {
      nodemailerMock.sendMail.mockRejectedValue(new Error('smtp unavailable'));

      await expect(sendMail(message)).rejects.toThrow('smtp unavailable');
      expect(nodemailerMock.close).toHaveBeenCalledTimes(1);
    });
  });

  describe('resend transport', () => {
    let fetchMock: ReturnType<typeof vi.fn>;

    beforeEach(() => {
      mockEnv.MAIL_PROVIDER = 'resend';
      mockEnv.MAIL_API_KEY = 're_test_key';
      fetchMock = vi.fn().mockResolvedValue({ ok: true, status: 200 });
      vi.stubGlobal('fetch', fetchMock);
    });

    it('posts the message to the Resend API', async () => {
      await sendMail(message);

      expect(fetchMock).toHaveBeenCalledWith('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: 'Bearer re_test_key',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: mockEnv.MAIL_FROM,
          to: [message.to],
          subject: message.subject,
          text: message.text,
          html: message.html,
        }),
      });
    });

    it('throws when Resend responds with an error', async () => {
      fetchMock.mockResolvedValue({ ok: false, status: 422 });

      await expect(sendMail(message)).rejects.toThrow('Failed to send email via Resend: 422');
    });

    it('throws when MAIL_API_KEY is missing', async () => {
      mockEnv.MAIL_API_KEY = undefined;

      await expect(sendMail(message)).rejects.toThrow('MAIL_API_KEY is required');
      expect(fetchMock).not.toHaveBeenCalled();
    });
  });
});
