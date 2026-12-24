import { describe, expect, it } from 'vitest';

import { normalizeDisplayName, validateDisplayName, validateEmail, validatePassword } from './validation';

const t = (id: string) => id;

describe('validation', () => {
  describe('validateEmail', () => {
    it('requires a value', () => {
      expect(validateEmail('   ', t)).toBe('auth.validation.emailRequired');
    });

    it('requires a valid format', () => {
      expect(validateEmail('not-an-email', t)).toBe('auth.validation.emailInvalid');
    });

    it('accepts a trimmed email', () => {
      expect(validateEmail(' alice@example.com ', t)).toBeNull();
    });
  });

  describe('validatePassword', () => {
    it('requires a value', () => {
      expect(validatePassword('', t)).toBe('auth.validation.passwordRequired');
    });

    it('requires minimum length', () => {
      expect(validatePassword('Ab1!', t)).toBe('auth.validation.passwordMin');
    });

    it('requires maximum length', () => {
      expect(validatePassword(`Aa1!${'x'.repeat(125)}`, t)).toBe('auth.validation.passwordMax');
    });

    it('requires complexity', () => {
      expect(validatePassword('password', t)).toBe('auth.validation.passwordComplexity');
    });

    it('accepts a strong password', () => {
      expect(validatePassword('Password1!', t)).toBeNull();
    });
  });

  describe('display name', () => {
    it('normalizes spaces', () => {
      expect(normalizeDisplayName('  Alice   Smith  ')).toBe('Alice Smith');
    });

    it('requires a value', () => {
      expect(validateDisplayName('   ', t)).toBe('auth.validation.displayNameRequired');
    });

    it('requires minimum length', () => {
      expect(validateDisplayName('Al', t)).toBe('auth.validation.displayNameMin');
    });

    it('requires maximum length', () => {
      expect(validateDisplayName('A'.repeat(31), t)).toBe('auth.validation.displayNameMax');
    });

    it('rejects unsupported characters', () => {
      expect(validateDisplayName('-Alice', t)).toBe('auth.validation.displayNameFormat');
    });

    it('accepts a valid name', () => {
      expect(validateDisplayName('  Alice_1   Smith-2 ', t)).toBeNull();
    });
  });
});
