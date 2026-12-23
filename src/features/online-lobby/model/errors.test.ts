import { describe, expect, it } from 'vitest';

import { getOnlineLobbyErrorMessage } from './errors';

describe('getOnlineLobbyErrorMessage', () => {
  it('translates known server errors', () => {
    expect(getOnlineLobbyErrorMessage(new Error('Room not found'))).toBe('Комната не найдена. Проверьте код.');
    expect(getOnlineLobbyErrorMessage(new Error('Room is full'))).toBe('В комнате уже два игрока.');
  });

  it('translates placement phase, validation and repeated confirmation errors', () => {
    expect(getOnlineLobbyErrorMessage(new Error('Placement phase is not active'))).toBe(
      'Сейчас нельзя подтвердить расстановку.',
    );
    expect(getOnlineLobbyErrorMessage(new Error('Placement has already been submitted'))).toBe('Флот уже подтверждён.');
    expect(getOnlineLobbyErrorMessage(new Error('Fleet must contain exactly 10 ships'))).toBe(
      'Нужно расставить весь флот из 10 кораблей.',
    );
    expect(getOnlineLobbyErrorMessage(new Error('Invalid placement for ship 9'))).toBe(
      'Расстановка кораблей недопустима. Проверьте позиции и попробуйте снова.',
    );
    expect(getOnlineLobbyErrorMessage(new Error('Unknown ship id: 10'))).toBe(
      'В расстановке указан неизвестный корабль.',
    );
    expect(getOnlineLobbyErrorMessage(new Error('Duplicate ship id: 0'))).toBe(
      'В расстановке есть повторяющиеся корабли.',
    );
  });

  it('keeps an unexpected error message and handles a non-error value', () => {
    expect(getOnlineLobbyErrorMessage(new Error('Unexpected room error'))).toBe('Unexpected room error');
    expect(getOnlineLobbyErrorMessage(null)).toBe('Не удалось выполнить действие. Попробуйте ещё раз.');
  });
});
