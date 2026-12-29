import type { FC } from 'react';

import { useNavigate } from 'react-router';

import { LazyProfilePage } from '../../config/lazyPages';
import { APP_PATHS } from '../../config/paths';

export const ProfileRoute: FC = () => {
  const navigate = useNavigate();

  return (
    <LazyProfilePage
      onBack={() => navigate(APP_PATHS.home)}
      onOpenOnlineLobby={() => navigate(APP_PATHS.onlineLobby)}
    />
  );
};
