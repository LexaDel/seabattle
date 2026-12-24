export function validateEmail(value: string, t: (id: string) => string): string | null {
  const email = value.trim();

  if (email.length === 0) {
    return t('auth.validation.emailRequired');
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return t('auth.validation.emailInvalid');
  }

  return null;
}

export function validatePassword(value: string, t: (id: string) => string): string | null {
  if (value.length === 0) {
    return t('auth.validation.passwordRequired');
  }

  if (value.length < 8) {
    return t('auth.validation.passwordMin');
  }

  if (value.length > 128) {
    return t('auth.validation.passwordMax');
  }

  if (!/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*()_+\-=[\]{};'":\\|,.<>/?]).{8,128}$/.test(value)) {
    return t('auth.validation.passwordComplexity');
  }

  return null;
}

export function normalizeDisplayName(value: string): string {
  return value.trim().replace(/\s+/g, ' ');
}

export function validateDisplayName(value: string, t: (id: string) => string): string | null {
  const displayName = normalizeDisplayName(value);

  if (displayName.length === 0) {
    return t('auth.validation.displayNameRequired');
  }

  if (displayName.length < 3) {
    return t('auth.validation.displayNameMin');
  }

  if (displayName.length > 30) {
    return t('auth.validation.displayNameMax');
  }

  if (!/^[a-zA-Z0-9]+(?:[ _-][a-zA-Z0-9]+)*$/.test(displayName)) {
    return t('auth.validation.displayNameFormat');
  }

  return null;
}
