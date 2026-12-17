import type { FC } from 'react';

import { Navigate, useSearchParams } from 'react-router';

import type { AuthScreenMode } from '../../../../pages/auth';
import type { AuthRouteState } from '../../model/types';

import { APP_PATHS } from '../../config/paths';

interface AuthDeepLinkRedirectProps {
  mode: AuthScreenMode;
}

export const AuthDeepLinkRedirect: FC<AuthDeepLinkRedirectProps> = ({ mode }) => {
  const [searchParams] = useSearchParams();
  const state: AuthRouteState = { mode, token: searchParams.get('token') ?? '' };

  return <Navigate replace to={APP_PATHS.login} state={state} />;
};
