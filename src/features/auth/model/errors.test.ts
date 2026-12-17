import { describe, expect, it } from 'vitest';

import { ApiError } from '../../../shared/api';
import { getAuthErrorMessage } from './errors';

describe('getAuthErrorMessage', () => {
  it('translates known server errors', () => {
    expect(getAuthErrorMessage(new ApiError('Invalid email or password', 401))).toBe('Неверный email или пароль');
  });

  it('preserves unknown server errors', () => {
    expect(getAuthErrorMessage(new ApiError('Something went wrong', 500))).toBe('Something went wrong');
  });

  it('uses the message of a regular error', () => {
    expect(getAuthErrorMessage(new Error('Network down'))).toBe('Network down');
  });

  it('returns a generic message for unknown values', () => {
    expect(getAuthErrorMessage('unexpected')).toBe('Произошла ошибка. Попробуйте ещё раз.');
  });
});
