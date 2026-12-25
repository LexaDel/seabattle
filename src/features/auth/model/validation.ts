import type { MessageKey } from '@/shared/i18n';

export function validateEmail(value: string): MessageKey | null {
  const email = value.trim();

  if (email.length === 0) {
    return 'auth.validation.emailRequired';
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return 'auth.validation.emailInvalid';
  }

  return null;
}

export function validatePassword(value: string): MessageKey | null {
  if (value.length === 0) {
    return 'auth.validation.passwordRequired';
  }

  if (value.length < 8) {
    return 'auth.validation.passwordMin';
  }

  if (value.length > 128) {
    return 'auth.validation.passwordMax';
  }

  if (!/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*()_+\-=[\]{};'":\\|,.<>/?]).{8,128}$/.test(value)) {
    return 'auth.validation.passwordComplexity';
  }

  return null;
}

export function normalizeDisplayName(value: string): string {
  return value.trim().replace(/\s+/g, ' ');
}

export function validateDisplayName(value: string): MessageKey | null {
  const displayName = normalizeDisplayName(value);

  if (displayName.length === 0) {
    return 'auth.validation.displayNameRequired';
  }

  if (displayName.length < 3) {
    return 'auth.validation.displayNameMin';
  }

  if (displayName.length > 30) {
    return 'auth.validation.displayNameMax';
  }

  if (!/^[a-zA-Z0-9]+(?:[ _-][a-zA-Z0-9]+)*$/.test(displayName)) {
    return 'auth.validation.displayNameFormat';
  }

  return null;
}
