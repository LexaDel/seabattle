const ERROR_MESSAGES: Record<string, string> = {
  Unauthorized: 'Сессия истекла. Войдите снова.',
  'websocket error': 'Не удалось подключиться к серверу. Проверьте соединение.',
  'xhr poll error': 'Не удалось подключиться к серверу. Проверьте соединение.',
  'Email verification is required for online play and statistics': 'Подтвердите email, чтобы играть по сети.',
  'Room not found': 'Комната не найдена. Проверьте код.',
  'Room is full': 'В комнате уже два игрока.',
  'Room is not accepting players': 'В эту комнату нельзя войти.',
  'Room has expired': 'Срок действия комнаты истёк.',
  'Room is closed': 'Комната закрыта.',
  'Player already has an active game': 'У вас уже есть активная партия.',
  'Only the room host can start the game': 'Только создатель комнаты может начать игру.',
  'Both players must be ready': 'Оба игрока должны быть готовы.',
  'Game needs two players': 'Дождитесь второго игрока.',
  'Game has already started': 'Игра уже началась.',
  'Use surrender to leave an active game': 'Во время партии выйти можно только через сдачу.',
  'Player is not a participant of this room': 'Вы не участвуете в этой комнате.',
  'Host left the room': 'Создатель покинул комнату.',
  'Both players disconnected': 'Оба игрока отключились. Комната закрыта.',
  'Reconnect window expired': 'Время на восстановление игры истекло. Комната закрыта.',
  'Placement phase is not active': 'Сейчас нельзя подтвердить расстановку.',
  'Placement has already been submitted': 'Флот уже подтверждён.',
  'Fleet must contain exactly 10 ships': 'Нужно расставить весь флот из 10 кораблей.',
  'Ships are required': 'Не удалось отправить расстановку: отсутствует список кораблей.',
  'Ships must be an array': 'Не удалось отправить расстановку: неверный формат флота.',
  'Ship ids must be unique': 'В расстановке есть повторяющиеся корабли.',
  'Ship orientation must be horizontal or vertical': 'У корабля указано неверное направление.',
  'Coordinates must be integers from 0 to 9': 'Корабль выходит за пределы поля.',
  'Ship id must be an integer from 0 to 9': 'В расстановке указан неизвестный корабль.',
};

const DYNAMIC_ERROR_MESSAGES: Array<{ pattern: RegExp; message: string }> = [
  { pattern: /^Unknown ship id: \d+$/, message: 'В расстановке указан неизвестный корабль.' },
  { pattern: /^Duplicate ship id: \d+$/, message: 'В расстановке есть повторяющиеся корабли.' },
  {
    pattern: /^Invalid placement for ship \d+$/,
    message: 'Расстановка кораблей недопустима. Проверьте позиции и попробуйте снова.',
  },
];

export function getOnlineLobbyErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message.length > 0) {
    const knownMessage = ERROR_MESSAGES[error.message];
    if (knownMessage !== undefined) {
      return knownMessage;
    }

    const dynamicMessage = DYNAMIC_ERROR_MESSAGES.find(({ pattern }) => pattern.test(error.message));
    if (dynamicMessage !== undefined) {
      return dynamicMessage.message;
    }

    return error.message;
  }

  return 'Не удалось выполнить действие. Попробуйте ещё раз.';
}
