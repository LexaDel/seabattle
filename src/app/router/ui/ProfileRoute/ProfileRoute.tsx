import type { FC } from 'react';

import { useNavigate } from 'react-router';

import { LazyProfilePage } from '../../config/lazyPages';
import { APP_PATHS } from '../../config/paths';

export const ProfileRoute: FC = () => {
  const navigate = useNavigate();
  const handleBack = () => {
    navigate(APP_PATHS.home);
  };

  const handleOpenOnlineLobby = () => {
    navigate(APP_PATHS.onlineLobby);
  };

  return <LazyProfilePage onBack={handleBack} onOpenOnlineLobby={handleOpenOnlineLobby} />;
};
