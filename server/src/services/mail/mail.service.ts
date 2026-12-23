import nodemailer from 'nodemailer';

import { env } from '../../config/env.js';
import { logger } from '../../logger.js';

export interface MailMessage {
  to: string;
  subject: string;
  text: string;
  html: string;
}

export async function sendMail(message: MailMessage): Promise<void> {
  if (env.MAIL_PROVIDER === 'resend') {
    await sendViaResend(message);
    return;
  }

  if (env.MAIL_PROVIDER === 'smtp') {
    await sendViaSmtp(message);
    return;
  }

  logger.info('Email sent (console transport)', {
    to: message.to,
    subject: message.subject,
    text: message.text,
  });
}

async function sendViaSmtp(message: MailMessage): Promise<void> {
  const transport = nodemailer.createTransport(env.MAIL_SMTP_URL);

  try {
    await transport.sendMail({
      from: env.MAIL_FROM,
      to: message.to,
      subject: message.subject,
      text: message.text,
      html: message.html,
    });
  } finally {
    transport.close();
  }
}

async function sendViaResend(message: MailMessage): Promise<void> {
  if (!env.MAIL_API_KEY) {
    throw new Error('MAIL_API_KEY is required when MAIL_PROVIDER=resend');
  }

  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.MAIL_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: env.MAIL_FROM,
      to: [message.to],
      subject: message.subject,
      text: message.text,
      html: message.html,
    }),
  });

  if (!response.ok) {
    throw new Error(`Failed to send email via Resend: ${response.status}`);
  }
}
