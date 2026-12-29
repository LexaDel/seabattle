import type { FC } from 'react';

import { useNavigate } from 'react-router';

import { LazyLocalGamePage } from '../../config/lazyPages';
import { APP_PATHS } from '../../config/paths';

export const LocalGameRoute: FC = () => {
  const navigate = useNavigate();
  const handleBack = () => {
    navigate(APP_PATHS.home);
  };

  return <LazyLocalGamePage onBack={handleBack} />;
};
