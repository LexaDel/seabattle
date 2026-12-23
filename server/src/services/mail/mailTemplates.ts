import type { MailMessage } from './mail.service.js';

import { env } from '../../config/env.js';

interface AuthEmailOptions {
  path: 'verify-email' | 'reset-password';
  token: string;
  subject: string;
  introduction: string;
  actionLabel: string;
  lifetimeText: string;
  ignoreText: string;
}

function buildAuthLink(path: AuthEmailOptions['path'], token: string): string {
  const baseUrl = env.APP_URL.replace(/\/$/, '');
  const url = new URL(`${baseUrl}/${path}`);
  url.searchParams.set('token', token);
  return url.toString();
}

function createAuthEmail(options: AuthEmailOptions): Omit<MailMessage, 'to'> {
  const link = buildAuthLink(options.path, options.token);
  const text = `${options.introduction}\n\n${options.actionLabel}:\n${link}\n\n${options.lifetimeText}\n${options.ignoreText}`;
  const html = `<!doctype html><html lang="ru"><body style="font-family:Arial,sans-serif;color:#172033;line-height:1.5"><h1 style="font-size:24px">Seabattle</h1><p>${options.introduction}</p><p><a href="${link}" style="display:inline-block;padding:12px 20px;background:#2563eb;color:#ffffff;text-decoration:none;border-radius:4px">${options.actionLabel}</a></p><p>Если кнопка не работает, откройте эту ссылку:<br><a href="${link}">${link}</a></p><p>${options.lifetimeText}<br>${options.ignoreText}</p></body></html>`;

  return {
    subject: options.subject,
    text,
    html,
  };
}

export function buildVerificationLink(token: string): string {
  return buildAuthLink('verify-email', token);
}

export function createVerificationEmail(token: string): Omit<MailMessage, 'to'> {
  return createAuthEmail({
    path: 'verify-email',
    token,
    subject: 'Подтвердите email в Seabattle',
    introduction: 'Здравствуйте! Подтвердите адрес электронной почты, чтобы открыть онлайн-игру.',
    actionLabel: 'Подтвердить email',
    lifetimeText: 'Ссылка действует 24 часа.',
    ignoreText: 'Если вы не регистрировались, просто проигнорируйте это письмо.',
  });
}

export function buildPasswordResetLink(token: string): string {
  return buildAuthLink('reset-password', token);
}

export function createPasswordResetEmail(token: string): Omit<MailMessage, 'to'> {
  return createAuthEmail({
    path: 'reset-password',
    token,
    subject: 'Сброс пароля в Seabattle',
    introduction: 'Здравствуйте! Мы получили запрос на установку нового пароля.',
    actionLabel: 'Установить новый пароль',
    lifetimeText: 'Ссылка действует 1 час.',
    ignoreText: 'Если вы не запрашивали сброс пароля, просто проигнорируйте это письмо.',
  });
}
