import type { FC } from 'react';

import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';

import type { AuthRouteState } from '../../model/types';

import { LazyAuthPage } from '../../config/lazyPages';
import { APP_PATHS } from '../../config/paths';

export const AuthRoute: FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const routeState = location.state as AuthRouteState | null;
  const [initial] = useState(() => ({
    mode: routeState?.mode ?? 'login',
    token: routeState?.token ?? '',
  }));

  useEffect(() => {
    if (routeState !== null) {
      navigate(APP_PATHS.login, { replace: true, state: null });
    }
  }, [navigate, routeState]);

  return (
    <LazyAuthPage
      initialMode={initial.mode}
      token={initial.token}
      onBack={() => navigate(APP_PATHS.home)}
      onRegister={() => navigate(APP_PATHS.signin)}
    />
  );
};
