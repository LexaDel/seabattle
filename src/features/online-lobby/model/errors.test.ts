import { describe, expect, it } from 'vitest';

import { getOnlineLobbyErrorMessage } from './errors';

const messages: Record<string, string> = {
  'online.error.roomNotFound': 'Комната не найдена. Проверьте код.',
  'online.error.roomFull': 'В комнате уже два игрока.',
  'online.error.placementNotActive': 'Сейчас нельзя подтвердить расстановку.',
  'online.error.placementAlreadySubmitted': 'Флот уже подтверждён.',
  'online.error.fleetSize': 'Нужно расставить весь флот из 10 кораблей.',
  'online.error.invalidPlacement': 'Расстановка кораблей недопустима. Проверьте позиции и попробуйте снова.',
  'online.error.unknownShip': 'В расстановке указан неизвестный корабль.',
  'online.error.duplicateShip': 'В расстановке есть повторяющиеся корабли.',
  'online.error.generic': 'Не удалось выполнить действие. Попробуйте ещё раз.',
};

const t = (key: string) => messages[key] ?? key;

describe('getOnlineLobbyErrorMessage', () => {
  it('maps known room errors to Russian messages', () => {
    expect(getOnlineLobbyErrorMessage(new Error('Room not found'), t)).toBe('Комната не найдена. Проверьте код.');
    expect(getOnlineLobbyErrorMessage(new Error('Room is full'), t)).toBe('В комнате уже два игрока.');
  });

  it('maps known placement errors to Russian messages', () => {
    expect(getOnlineLobbyErrorMessage(new Error('Placement phase is not active'), t)).toBe(
      'Сейчас нельзя подтвердить расстановку.',
    );
    expect(getOnlineLobbyErrorMessage(new Error('Placement has already been submitted'), t)).toBe(
      'Флот уже подтверждён.',
    );
    expect(getOnlineLobbyErrorMessage(new Error('Fleet must contain exactly 10 ships'), t)).toBe(
      'Нужно расставить весь флот из 10 кораблей.',
    );
    expect(getOnlineLobbyErrorMessage(new Error('Invalid placement: diagonal touch at (0,0) and (1,1)'), t)).toBe(
      'Расстановка кораблей недопустима. Проверьте позиции и попробуйте снова.',
    );
    expect(getOnlineLobbyErrorMessage(new Error('Unknown ship id: 10'), t)).toBe(
      'В расстановке указан неизвестный корабль.',
    );
    expect(getOnlineLobbyErrorMessage(new Error('Duplicate ship id: 2'), t)).toBe(
      'В расстановке есть повторяющиеся корабли.',
    );
  });

  it('falls back to a generic Russian message', () => {
    expect(getOnlineLobbyErrorMessage(new Error('Some new backend error'), t)).toBe(
      'Не удалось выполнить действие. Попробуйте ещё раз.',
    );
    expect(getOnlineLobbyErrorMessage(null, t)).toBe('Не удалось выполнить действие. Попробуйте ещё раз.');
  });
});
