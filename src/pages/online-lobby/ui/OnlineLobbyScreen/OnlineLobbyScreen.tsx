import type { FC, FormEvent } from 'react';

import { useState } from 'react';

import { Button } from '@/shared/ui/Button';
import { Input } from '@/shared/ui/Input';

import { OnlineGame } from '../../../../features/online-game';
import { useOnlineLobby } from '../../../../features/online-lobby';

import './OnlineLobbyScreen.scss';

interface OnlineLobbyScreenProps {
  onBack: () => void;
}

export const OnlineLobbyScreen: FC<OnlineLobbyScreenProps> = ({ onBack }) => {
  const {
    connectionStatus,
    room,
    gameView,
    restoreCode,
    error,
    pendingAction,
    currentUserId,
    createRoom,
    joinRoom,
    setReady,
    startRoom,
    leaveRoom,
    surrenderRoom,
    takeShot,
    reconnectRoom,
    dismissRestore,
    retryConnection,
  } = useOnlineLobby();
  const [roomCode, setRoomCode] = useState('');

  const isBusy = pendingAction !== null;
  const isOnline = connectionStatus === 'online';
  const isHost = room?.players[0]?.id === currentUserId;
  const currentPlayer = room?.players.find((player) => player.id === currentUserId);
  const allPlayersReady = room?.players.length === 2 && room.players.every((player) => player.ready);

  const handleJoin = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    void joinRoom(roomCode).then((joined) => {
      if (joined) {
        setRoomCode('');
      }
    });
  };

  const handleLeave = async () => {
    if (room === null || (await (room.status === 'IN_PROGRESS' ? surrenderRoom() : leaveRoom()))) {
      onBack();
    }
  };

  if (room !== null && room.status !== 'PENDING' && gameView !== null) {
    const canShoot =
      isOnline &&
      pendingAction === null &&
      gameView.game.status === 'IN_PROGRESS' &&
      gameView.game.currentTurnUserId === currentUserId &&
      gameView.game.pausedUserId === null;

    return (
      <OnlineGame
        view={gameView}
        currentUserId={currentUserId}
        onShot={canShoot ? takeShot : undefined}
        onBack={() => void handleLeave()}
      />
    );
  }

  return (
    <section className="online-lobby">
      <header className="online-lobby-header">
        <div>
          <p className="online-lobby-eyebrow">Онлайн</p>
          <h1 className="online-lobby-title">Сетевая игра</h1>
        </div>
        <Button size="small" onClick={() => void handleLeave()}>
          ← На главную
        </Button>
      </header>

      <p className="online-lobby-connection" role="status">
        {connectionStatus === 'connecting' && 'Подключаемся к серверу…'}
        {connectionStatus === 'online' && 'Сервер доступен'}
        {connectionStatus === 'error' && 'Нет соединения с сервером'}
      </p>

      {error !== null && (
        <div className="online-lobby-error" role="alert">
          {error}
        </div>
      )}

      {connectionStatus === 'error' && (
        <Button primary onClick={retryConnection}>
          Повторить подключение
        </Button>
      )}

      {room === null && restoreCode !== null && (
        <div className="online-lobby-restore" role="status">
          <span>
            Найдена комната <strong>{restoreCode}</strong>. Восстановить игру?
          </span>
          <div className="online-lobby-restore-actions">
            <Button
              primary
              disabled={!isOnline || isBusy}
              onClick={() => void reconnectRoom()}
            >
              {pendingAction === 'reconnect' ? 'Восстанавливаем…' : 'Восстановить игру'}
            </Button>
            <Button size="small" onClick={dismissRestore}>
              Не сейчас
            </Button>
          </div>
        </div>
      )}

      {room === null ? (
        <div className="online-lobby-actions">
          <section className="online-lobby-panel">
            <h2>Создать комнату</h2>
            <p>Получите код и отправьте его сопернику.</p>
            <Button
              primary
              disabled={!isOnline || isBusy}
              onClick={() => void createRoom()}
            >
              {pendingAction === 'create' ? 'Создаём…' : 'Создать комнату'}
            </Button>
          </section>

          <form className="online-lobby-panel" onSubmit={handleJoin}>
            <h2>Войти по коду</h2>
            <label className="online-lobby-field">
              <span>Код комнаты</span>
              <Input
                className="online-lobby-code-input"
                value={roomCode}
                maxLength={8}
                autoCapitalize="characters"
                autoComplete="off"
                onChange={(event) => setRoomCode(event.target.value.toUpperCase())}
              />
            </label>
            <Button primary type="submit" disabled={!isOnline || isBusy}>
              {pendingAction === 'join' ? 'Входим…' : 'Войти по коду'}
            </Button>
          </form>
        </div>
      ) : (
        <section className="online-lobby-room">
          <p className="online-lobby-code">
            Код комнаты: <strong>{room.roomCode}</strong>
          </p>
          <p className="online-lobby-waiting">
            {room.players.length < 2
              ? 'Ожидаем соперника…'
              : allPlayersReady
                ? 'Оба игрока готовы.'
                : 'Соперник в комнате. Подтвердите готовность.'}
          </p>

          <ul className="online-lobby-players">
            {room.players.map((player, index) => (
              <li key={player.id} className="online-lobby-player">
                <span>
                  {player.displayName}
                  {index === 0 ? ' (хост)' : ''}
                </span>
                <span>{player.ready ? 'Готов' : 'Не готов'}</span>
                <span className={player.connected ? 'online-lobby-online' : 'online-lobby-offline'}>
                  {player.connected ? 'Онлайн' : 'Отключился'}
                </span>
              </li>
            ))}
          </ul>

          {room.status === 'PENDING' ? (
            <div className="online-lobby-room-actions">
              <Button
                primary
                disabled={!isOnline || isBusy}
                onClick={() => void setReady(currentPlayer?.ready !== true)}
              >
                {pendingAction === 'ready'
                  ? 'Сохраняем…'
                  : currentPlayer?.ready === true
                    ? 'Отменить готовность'
                    : 'Я готов'}
              </Button>
              {isHost && (
                <Button
                  primary
                  disabled={!isOnline || isBusy || !allPlayersReady}
                  onClick={() => void startRoom()}
                >
                  {pendingAction === 'start' ? 'Начинаем…' : 'Начать игру'}
                </Button>
              )}
            </div>
          ) : (
            <p className="online-lobby-started" role="status">
              Партия началась. Игровой экран появится в следующем шаге.
            </p>
          )}

          <Button
            size="small"
            className="online-lobby-leave"
            disabled={!isOnline || isBusy}
            onClick={() => void handleLeave()}
          >
            {pendingAction === 'leave' ? 'Выходим…' : 'Покинуть комнату'}
          </Button>
        </section>
      )}
    </section>
  );
};
