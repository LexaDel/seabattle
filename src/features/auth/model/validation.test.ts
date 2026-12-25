import { describe, expect, it } from 'vitest';

import { normalizeDisplayName, validateDisplayName, validateEmail, validatePassword } from './validation';

describe('validation', () => {
  describe('validateEmail', () => {
    it('requires a value', () => {
      expect(validateEmail('   ')).toBe('auth.validation.emailRequired');
    });

    it('requires a valid format', () => {
      expect(validateEmail('not-an-email')).toBe('auth.validation.emailInvalid');
    });

    it('accepts a trimmed email', () => {
      expect(validateEmail(' alice@example.com ')).toBeNull();
    });
  });

  describe('validatePassword', () => {
    it('requires a value', () => {
      expect(validatePassword('')).toBe('auth.validation.passwordRequired');
    });

    it('requires minimum length', () => {
      expect(validatePassword('Ab1!')).toBe('auth.validation.passwordMin');
    });

    it('requires maximum length', () => {
      expect(validatePassword(`Aa1!${'x'.repeat(125)}`)).toBe('auth.validation.passwordMax');
    });

    it('requires complexity', () => {
      expect(validatePassword('password')).toBe('auth.validation.passwordComplexity');
    });

    it('accepts a strong password', () => {
      expect(validatePassword('Password1!')).toBeNull();
    });
  });

  describe('display name', () => {
    it('normalizes spaces', () => {
      expect(normalizeDisplayName('  Alice   Smith  ')).toBe('Alice Smith');
    });

    it('requires a value', () => {
      expect(validateDisplayName('   ')).toBe('auth.validation.displayNameRequired');
    });

    it('requires minimum length', () => {
      expect(validateDisplayName('Al')).toBe('auth.validation.displayNameMin');
    });

    it('requires maximum length', () => {
      expect(validateDisplayName('A'.repeat(31))).toBe('auth.validation.displayNameMax');
    });

    it('rejects unsupported characters', () => {
      expect(validateDisplayName('-Alice')).toBe('auth.validation.displayNameFormat');
    });

    it('accepts a valid name', () => {
      expect(validateDisplayName('  Alice_1   Smith-2 ')).toBeNull();
    });
  });
});
