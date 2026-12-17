import type { FC } from 'react';

import { useState } from 'react';

import type { HomeUser } from '../../../pages/home';

import { AuthScreen } from '../../../pages/auth';
import { HomeScreen } from '../../../pages/home';
import { LocalGameScreen } from '../../../pages/local-game';

type Screen = 'home' | 'local' | 'auth';

const user: HomeUser | null = null;

export const App: FC = () => {
  const [screen, setScreen] = useState<Screen>('home');

  const goHome = () => {
    setScreen('home');
  };

  if (screen === 'local') {
    return <LocalGameScreen onBack={goHome} />;
  }

  if (screen === 'auth') {
    return <AuthScreen onBack={goHome} />;
  }

  return <HomeScreen user={user} onLocalGame={() => setScreen('local')} onAuth={() => setScreen('auth')} />;
};
