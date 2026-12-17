import type { FC } from 'react';

import { useNavigate } from 'react-router';

import { LazyOnlineLobbyPage } from '../../config/lazyPages';
import { APP_PATHS } from '../../config/paths';

export const OnlineLobbyRoute: FC = () => {
  const navigate = useNavigate();

  return <LazyOnlineLobbyPage onBack={() => navigate(APP_PATHS.home)} />;
};
