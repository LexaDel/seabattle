import { describe, expect, it } from 'vitest';

import { getOnlineLobbyErrorMessage } from './errors';

describe('getOnlineLobbyErrorMessage', () => {
  it('translates known server errors', () => {
    expect(getOnlineLobbyErrorMessage(new Error('Room not found'))).toBe('Комната не найдена. Проверьте код.');
    expect(getOnlineLobbyErrorMessage(new Error('Room is full'))).toBe('В комнате уже два игрока.');
  });

  it('keeps an unexpected error message and handles a non-error value', () => {
    expect(getOnlineLobbyErrorMessage(new Error('Unexpected room error'))).toBe('Unexpected room error');
    expect(getOnlineLobbyErrorMessage(null)).toBe('Не удалось выполнить действие. Попробуйте ещё раз.');
  });
});
