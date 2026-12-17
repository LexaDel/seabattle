import type { FC } from 'react';

import { useNavigate } from 'react-router';

import { useAuth } from '../../../../features/auth';
import { LazyHomePage } from '../../config/lazyPages';
import { APP_PATHS } from '../../config/paths';

export const HomeRoute: FC = () => {
  const { user, restoreError, logout, resendVerification, retryRestore } = useAuth();
  const navigate = useNavigate();

  return (
    <LazyHomePage
      user={user === null ? null : { displayName: user.displayName, emailVerified: user.emailVerified }}
      restoreError={restoreError}
      onLocalGame={() => navigate(APP_PATHS.localGame)}
      onAuth={() => navigate(APP_PATHS.login)}
      onOnlineGame={() => navigate(APP_PATHS.onlineLobby)}
      onProfile={() => navigate(APP_PATHS.profile)}
      onLogout={() => {
        void logout();
      }}
      onResendVerification={resendVerification}
      onRetryRestore={retryRestore}
    />
  );
};
