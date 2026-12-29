import type { FC } from 'react';

import { useNavigate } from 'react-router';

import { LazyOnlineLobbyPage } from '../../config/lazyPages';
import { APP_PATHS } from '../../config/paths';

export const OnlineLobbyRoute: FC = () => {
  const navigate = useNavigate();
  const handleBack = () => {
    navigate(APP_PATHS.home);
  };

  return <LazyOnlineLobbyPage onBack={handleBack} />;
};
