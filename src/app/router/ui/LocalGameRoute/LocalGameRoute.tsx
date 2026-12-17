import type { FC } from 'react';

import { useNavigate } from 'react-router';

import { LazyLocalGamePage } from '../../config/lazyPages';
import { APP_PATHS } from '../../config/paths';

export const LocalGameRoute: FC = () => {
  const navigate = useNavigate();

  return <LazyLocalGamePage onBack={() => navigate(APP_PATHS.home)} />;
};
