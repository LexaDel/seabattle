import type { FC } from 'react';

import './AuthScreen.scss';

interface AuthScreenProps {
  onBack: () => void;
}

export const AuthScreen: FC<AuthScreenProps> = ({ onBack }) => {
  return (
    <section className="auth-screen">
      <div className="auth-screen-card">
        <p className="auth-screen-eyebrow">Аккаунт</p>
        <h1 className="auth-screen-title">Вход и регистрация</h1>
        <p className="auth-screen-text">Аккаунт нужен для сетевой игры, профиля и статистики побед.</p>
        <p className="auth-screen-note">Формы входа и регистрации появятся на следующем шаге.</p>
        <button type="button" className="auth-screen-back" onClick={onBack}>
          На главную
        </button>
      </div>
    </section>
  );
};
