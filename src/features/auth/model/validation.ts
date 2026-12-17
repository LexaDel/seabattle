const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DISPLAY_NAME_REGEX = /^[a-zA-Z0-9]+(?:[ _-][a-zA-Z0-9]+)*$/;
const PASSWORD_COMPLEXITY_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]).{8,128}$/;

export function validateEmail(value: string): string | null {
  const email = value.trim();

  if (email.length === 0) {
    return 'Введите email';
  }

  if (!EMAIL_REGEX.test(email)) {
    return 'Введите корректный email';
  }

  return null;
}

export function validatePassword(value: string): string | null {
  if (value.length === 0) {
    return 'Введите пароль';
  }

  if (value.length < 8) {
    return 'Пароль должен быть не короче 8 символов';
  }

  if (value.length > 128) {
    return 'Пароль должен быть не длиннее 128 символов';
  }

  if (!PASSWORD_COMPLEXITY_REGEX.test(value)) {
    return 'Пароль должен содержать заглавную и строчную буквы, цифру и специальный символ';
  }

  return null;
}

export function normalizeDisplayName(value: string): string {
  return value.trim().replace(/\s+/g, ' ');
}

export function validateDisplayName(value: string): string | null {
  const displayName = normalizeDisplayName(value);

  if (displayName.length === 0) {
    return 'Введите имя игрока';
  }

  if (displayName.length < 3) {
    return 'Имя должно быть не короче 3 символов';
  }

  if (displayName.length > 30) {
    return 'Имя должно быть не длиннее 30 символов';
  }

  if (!DISPLAY_NAME_REGEX.test(displayName)) {
    return 'Имя может содержать буквы, цифры, пробелы, дефисы и подчёркивания';
  }

  return null;
}
