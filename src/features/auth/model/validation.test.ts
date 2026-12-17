import { describe, expect, it } from 'vitest';

import { normalizeDisplayName, validateDisplayName, validateEmail, validatePassword } from './validation';

describe('auth validation', () => {
  describe('validateEmail', () => {
    it('requires an email', () => {
      expect(validateEmail('   ')).toBe('Введите email');
    });

    it('rejects malformed emails', () => {
      expect(validateEmail('not-an-email')).toBe('Введите корректный email');
    });

    it('accepts valid emails with surrounding spaces', () => {
      expect(validateEmail(' alice@example.com ')).toBeNull();
    });
  });

  describe('validatePassword', () => {
    it('requires a password', () => {
      expect(validatePassword('')).toBe('Введите пароль');
    });

    it('rejects short passwords', () => {
      expect(validatePassword('Ab1!')).toBe('Пароль должен быть не короче 8 символов');
    });

    it('rejects long passwords', () => {
      expect(validatePassword(`Aa1!${'x'.repeat(125)}`)).toBe('Пароль должен быть не длиннее 128 символов');
    });

    it('requires all character classes', () => {
      expect(validatePassword('password')).toBe(
        'Пароль должен содержать заглавную и строчную буквы, цифру и специальный символ',
      );
    });

    it('accepts a strong password', () => {
      expect(validatePassword('Password1!')).toBeNull();
    });
  });

  describe('display name', () => {
    it('normalizes whitespace and trims the name', () => {
      expect(normalizeDisplayName('  Alice   Smith  ')).toBe('Alice Smith');
    });

    it('requires a name', () => {
      expect(validateDisplayName('   ')).toBe('Введите имя игрока');
    });

    it('rejects short names', () => {
      expect(validateDisplayName('Al')).toBe('Имя должно быть не короче 3 символов');
    });

    it('rejects long names', () => {
      expect(validateDisplayName('A'.repeat(31))).toBe('Имя должно быть не длиннее 30 символов');
    });

    it('rejects unsupported separators', () => {
      expect(validateDisplayName('-Alice')).toBe('Имя может содержать буквы, цифры, пробелы, дефисы и подчёркивания');
    });

    it('accepts a valid normalized name', () => {
      expect(validateDisplayName('  Alice_1   Smith-2 ')).toBeNull();
    });
  });
});
