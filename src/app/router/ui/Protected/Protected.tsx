import type { FC } from 'react';

import { Navigate, Outlet } from 'react-router';

import { useAuth } from '../../../../features/auth';
import { APP_PATHS } from '../../config/paths';

interface ProtectedProps {
  requireVerifiedEmail?: boolean;
}

export const Protected: FC<ProtectedProps> = ({ requireVerifiedEmail = false }) => {
  const { user } = useAuth();

  if (user === null) {
    return <Navigate replace to={APP_PATHS.login} />;
  }

  if (requireVerifiedEmail && !user.emailVerified) {
    return <Navigate replace to={APP_PATHS.home} />;
  }

  return <Outlet />;
};
