import { ApiError } from '@/shared/api';
import { describe, expect, it } from 'vitest';

import { getAuthErrorMessage } from './errors';

describe('getAuthErrorMessage', () => {
  it('translates known server errors', () => {
    expect(getAuthErrorMessage(new ApiError('Invalid email or password', 401))).toBe('Неверный email или пароль');
  });

  it('returns a friendly message for server errors', () => {
    expect(getAuthErrorMessage(new ApiError('Something went wrong', 500))).toBe(
      'Сервис временно недоступен. Попробуйте позже.',
    );
  });

  it('uses the message of a regular error', () => {
    expect(getAuthErrorMessage(new Error('Network down'))).toBe('Network down');
  });

  it('returns a generic message for unknown values', () => {
    expect(getAuthErrorMessage('unexpected')).toBe('Произошла ошибка. Попробуйте ещё раз.');
  });
});
