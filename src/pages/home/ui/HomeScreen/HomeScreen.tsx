import type { FC } from 'react';

import './HomeScreen.scss';

export interface HomeUser {
  displayName: string;
  emailVerified: boolean;
}

interface HomeScreenProps {
  user: HomeUser | null;
  onLocalGame: () => void;
  onAuth: () => void;
  onOnlineGame?: () => void;
  onProfile?: () => void;
}

export const HomeScreen: FC<HomeScreenProps> = ({ user, onLocalGame, onAuth, onOnlineGame, onProfile }) => {
  const onlineAvailable = user?.emailVerified === true;
  const unavailableHint = user === null ? 'Войдите в аккаунт' : 'Подтвердите email';
  const onlineHintId = 'home-online-hint';
  const profileHintId = 'home-profile-hint';

  return (
    <div className="home">
      <header className="home-header">
        <div className="home-brand">
          <p className="home-eyebrow">Онлайн-морской бой</p>
          <h1 className="home-title">Морской бой</h1>
        </div>
        <div className="home-session">
          <span className="home-session-label">{user === null ? 'Гость' : user.displayName}</span>
          {user === null && (
            <button type="button" className="home-auth" onClick={onAuth}>
              Войти / Зарегистрироваться
            </button>
          )}
        </div>
      </header>

      <main className="home-main">
        <p className="home-lead">Играйте локально или сразитесь с другим игроком по сети.</p>

        <nav className="home-menu" aria-label="Главное меню">
          <button type="button" className="home-card" onClick={onLocalGame}>
            <span className="home-card-title">Локальная игра</span>
            <span className="home-card-description">
              Один или два игрока на этом устройстве, либо против компьютера.
            </span>
          </button>

          <button
            type="button"
            className="home-card"
            disabled={!onlineAvailable}
            aria-describedby={onlineAvailable ? undefined : onlineHintId}
            onClick={onOnlineGame}
          >
            <span className="home-card-title">Играть по сети</span>
            <span className="home-card-description">Создайте комнату или войдите по коду.</span>
            {!onlineAvailable && (
              <span className="home-card-hint" id={onlineHintId}>
                {unavailableHint}
              </span>
            )}
          </button>

          <button
            type="button"
            className="home-card"
            disabled={!onlineAvailable}
            aria-describedby={onlineAvailable ? undefined : profileHintId}
            onClick={onProfile}
          >
            <span className="home-card-title">Профиль</span>
            <span className="home-card-description">Победы, поражения и процент побед.</span>
            {!onlineAvailable && (
              <span className="home-card-hint" id={profileHintId}>
                {unavailableHint}
              </span>
            )}
          </button>
        </nav>
      </main>
    </div>
  );
};
