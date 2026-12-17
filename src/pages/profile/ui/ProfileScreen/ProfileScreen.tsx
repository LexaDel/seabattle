import type { FC } from 'react';

import { getAuthErrorMessage, useAuth } from '../../../../features/auth';
import { getWinRate, useProfileQuery } from '../../../../features/profile';

import './ProfileScreen.scss';

interface ProfileScreenProps {
  onBack: () => void;
}

export const ProfileScreen: FC<ProfileScreenProps> = ({ onBack }) => {
  const { user } = useAuth();
  const { data, error, isLoading, refetch } = useProfileQuery();
  const winRate = data === undefined ? null : getWinRate(data.wins, data.losses);

  return (
    <section className="profile-screen">
      <header className="profile-screen-header">
        <div>
          <p className="profile-screen-eyebrow">Аккаунт</p>
          <h1 className="profile-screen-title">Профиль</h1>
        </div>
        <button type="button" className="profile-screen-back" onClick={onBack}>
          ← На главную
        </button>
      </header>

      <dl className="profile-screen-name">
        <dt>Имя игрока</dt>
        <dd>{user?.displayName}</dd>
      </dl>

      {isLoading && <p role="status">Загружаем статистику…</p>}

      {error !== null && (
        <div className="profile-screen-error" role="alert">
          <span>{getAuthErrorMessage(error)}</span>
          <button
            type="button"
            className="profile-screen-retry"
            onClick={() => {
              void refetch();
            }}
          >
            Повторить
          </button>
        </div>
      )}

      {data !== undefined && (
        <dl className="profile-screen-stats">
          <div>
            <dt>Победы</dt>
            <dd>{data.wins}</dd>
          </div>
          <div>
            <dt>Поражения</dt>
            <dd>{data.losses}</dd>
          </div>
          <div>
            <dt>Процент побед</dt>
            <dd>{winRate === null ? '—' : `${winRate}%`}</dd>
          </div>
        </dl>
      )}
    </section>
  );
};
