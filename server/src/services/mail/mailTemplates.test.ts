import { describe, expect, it, vi } from 'vitest';

const mockEnv = vi.hoisted(() => ({
  APP_URL: 'https://seabattle.example.com',
}));

vi.mock('../../config/env.js', () => ({ env: mockEnv }));

import {
  buildPasswordResetLink,
  buildVerificationLink,
  createPasswordResetEmail,
  createVerificationEmail,
} from './mailTemplates.js';

describe('auth mail templates', () => {
  it('builds the verification link', () => {
    expect(buildVerificationLink('abc')).toBe('https://seabattle.example.com/verify-email?token=abc');
  });

  it('builds the verification link with a subpath APP_URL', () => {
    mockEnv.APP_URL = 'https://lexadel.github.io/seabattle/';
    expect(buildVerificationLink('abc')).toBe('https://lexadel.github.io/seabattle/verify-email?token=abc');
    mockEnv.APP_URL = 'https://seabattle.example.com';
  });

  it('renders verification text and html with a shared layout', () => {
    const email = createVerificationEmail('abc');
    const link = 'https://seabattle.example.com/verify-email?token=abc';

    expect(email.subject).toBe('Подтвердите email в Seabattle');
    expect(email.text).toContain(link);
    expect(email.text).toContain('24 часа');
    expect(email.html).toContain('<!doctype html>');
    expect(email.html).toContain('Подтвердить email');
    expect(email.html).toContain(link);
  });

  it('builds the password reset link', () => {
    expect(buildPasswordResetLink('abc')).toBe('https://seabattle.example.com/reset-password?token=abc');
  });

  it('renders password reset text and html with a shared layout', () => {
    const email = createPasswordResetEmail('abc');
    const link = 'https://seabattle.example.com/reset-password?token=abc';

    expect(email.subject).toBe('Сброс пароля в Seabattle');
    expect(email.text).toContain(link);
    expect(email.text).toContain('1 час');
    expect(email.html).toContain('<!doctype html>');
    expect(email.html).toContain('Установить новый пароль');
    expect(email.html).toContain(link);
  });
});
