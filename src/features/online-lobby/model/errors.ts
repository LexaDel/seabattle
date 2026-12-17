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
};

export function getOnlineLobbyErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message.length > 0) {
    return ERROR_MESSAGES[error.message] ?? error.message;
  }

  return 'Не удалось выполнить действие. Попробуйте ещё раз.';
}
