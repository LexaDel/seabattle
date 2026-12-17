import type { FC } from 'react';

import { useNavigate } from 'react-router';

import { LazyRegisterPage } from '../../config/lazyPages';
import { APP_PATHS } from '../../config/paths';

export const RegisterRoute: FC = () => {
  const navigate = useNavigate();

  return <LazyRegisterPage onBack={() => navigate(APP_PATHS.home)} onLogin={() => navigate(APP_PATHS.login)} />;
};
