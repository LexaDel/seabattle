import type { FC } from 'react';

import { useNavigate } from 'react-router';

import { LazyRegisterPage } from '../../config/lazyPages';
import { APP_PATHS } from '../../config/paths';

export const RegisterRoute: FC = () => {
  const navigate = useNavigate();
  const handleBack = () => {
    navigate(APP_PATHS.home);
  };

  const handleLogin = () => {
    navigate(APP_PATHS.login);
  };

  return <LazyRegisterPage onBack={handleBack} onLogin={handleLogin} />;
};
